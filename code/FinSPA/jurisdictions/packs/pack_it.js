/**
 * @file pack_it.js
 * @description Länder-Pack Italien (IT) für FinBundle Pro RC10 — INPS / Fondo Pensione (5'300 € ab 2026),
 * Imposta sostitutiva 26% (12.5% Staatsanleihen), 0.2% Imposta di bollo & IFTT Tobin Tax.
 */

const packIT = {
  code: 'IT',
  flag: '🇮🇹',
  name: {
    de: 'Italien',
    en: 'Italy',
    fr: 'Italie',
    it: 'Italia'
  },
  defaultCurrency: 'EUR',
  retirementAge: 67,
  locale: { de: 'de-DE', en: 'en-GB', fr: 'fr-FR', it: 'it-IT' },
  taxYear: {
    type: 'calendar',
    startMonth: 1,
    startDay: 1,
    endMonth: 12,
    endDay: 31,
    label: { de: 'Kalenderjahr (01.01.–31.12.)', en: 'Calendar Year (Jan 1 – Dec 31)', fr: 'Année civile (01.01–31.12)', it: 'Anno solare (01.01–31.12)' }
  },
  summary: {
    de: 'INPS / Fondo Pensione (ab 2026: 5\'300 € p.a.), Imposta sostitutiva 26 % (12.5 % Staatsanleihen), 0.2 % Imposta di bollo & IFTT Tobin Tax.',
    en: 'INPS / Fondo Pensione (€5,300/yr from 2026), 26% capital gains/dividend tax (12.5% govt bonds), 0.2% Bollo & IFTT Tobin Tax.',
    fr: 'INPS / Fondo Pensione (5\'300 €/an dès 2026), Imposta sostitutiva 26 %, 0.2 % Imposta di bollo & taxe Tobin IFTT.',
    it: 'INPS / Fondo Pensione (5\'300 €/anno dal 2026), Imposta sostitutiva 26% (12.5% titoli di Stato), 0.2% Bollo & IFTT Tobin Tax.'
  },
  assetClassLabels: {
    pension_cash: { de: 'INPS / TFR (1. Säule)', en: 'INPS / TFR (Public Pension)', fr: 'INPS / TFR', it: 'INPS / TFR (Previdenza pubblica)' },
    pension_3a_cash: { de: 'Fondo Pensione (Garantiert)', en: 'Pension Fund (Guaranteed)', fr: 'Fondo Pensione (Garanti)', it: 'Fondo Pensione (Linea garantita)' },
    pension_3a_fund: { de: 'Fondo Pensione Aperto / ETF', en: 'Open Pension Fund', fr: 'Fondo Pensione Aperto', it: 'Fondo Pensione Aperto' },
    pension_3a_managed: { de: 'PIP / Fondo Pensione Negoziale', en: 'PIP / Managed Pension Plan', fr: 'PIP / Plan retraite géré', it: 'PIP / Fondo Pensione Negoziale' },
    pension_fund: { de: 'PIR (Piano Individuale di Risparmio)', en: 'PIR Tax-Advantaged Fund', fr: 'PIR Fonds italien', it: 'PIR (Piano Individuale di Risparmio)' }
  },
  pension: {
    systemName: { de: 'Italienisches Vorsorgesystem (INPS & Fondo Pensione)', en: 'Italian Pension System (INPS & Fondo Pensione)', fr: 'Système italien (INPS & Fondo Pensione)', it: 'Previdenza complementare italiana (INPS & Fondo Pensione)' },
    supportsBuyIn: false,
    employmentOptions: [
      { id: 'employed', label: { de: 'Standard-Abzug (5\'300 € ab 2026)', en: 'Standard Deduction (€5,300 from 2026)', fr: 'Déduction standard (5\'300 €)', it: 'Deduzione ordinaria (5\'300 € dal 2026)' } },
      { id: 'first_occupation', label: { de: 'Berufseinsteiger Bonus (max. 7\'950 €)', en: 'First-Employment Bonus (up to €7,950)', fr: 'Bonus premier emploi (max. 7\'950 €)', it: 'Bonus prima occupazione (fino a 7\'950 €)' } }
    ],
    buckets: [
      {
        id: 'fondo_pensione',
        name: { de: 'Fondo Pensione / PIP', en: 'Fondo Pensione / PIP', fr: 'Fondo Pensione / PIP', it: 'Fondo Pensione / PIP' },
        assetClasses: ['pension_3a_cash', 'pension_3a_fund', 'pension_3a_managed'],
        currency: 'EUR',
        limitsByYear: {
          2025: { employed: 5164.57, first_occupation: 7746.86, selfEmployedCap: 5164.57 },
          2026: { employed: 5300, first_occupation: 7950, selfEmployedCap: 5300 },
          2027: { employed: 5300, first_occupation: 7950, selfEmployedCap: 5300 }
        }
      }
    ]
  },
  tradeCosts: {
    buy: [
      { key: 'courtage', subCategory: 'Commissioni', label: { de: 'Order-Kommission (Commissioni)', en: 'Brokerage Commission', fr: 'Commissions', it: 'Commissioni di negoziazione' }, visible: true },
      {
        key: 'stampDuty',
        subCategory: 'IFTT / Tobin Tax',
        label: { de: 'IFTT / Tobin Tax (IT-Aktien)', en: 'IFTT / Italian Tobin Tax', fr: 'IFTT / Taxe Tobin IT', it: 'Tobin Tax (IFTT)' },
        visible: true,
        presets: [
          { label: '0%', rate: 0 },
          { label: '0.1% Borsa', rate: 0.001 },
          { label: '0.2% OTC', rate: 0.002 }
        ]
      },
      { key: 'otherFees', subCategory: 'Sonstige Gebühren', label: { de: 'Sonstige Spesen', en: 'Other Fees', fr: 'Autres frais', it: 'Altre spese' }, visible: true }
    ],
    sell: [
      { key: 'courtage', subCategory: 'Commissioni', label: { de: 'Order-Kommission (Commissioni)', en: 'Brokerage Commission', fr: 'Commissions', it: 'Commissioni di negoziazione' }, visible: true },
      {
        key: 'stampDuty',
        subCategory: 'Imposta sostitutiva',
        label: { de: 'Imposta sostitutiva (26 % auf Gewinn)', en: 'Capital Gains Tax (26%)', fr: 'Impôt plus-values (26 %)', it: 'Imposta sostitutiva (26%)' },
        visible: true,
        presets: [
          { label: '0%', rate: 0 },
          { label: '12.5% BTP', rate: 0.125 },
          { label: '26% IT', rate: 0.26 }
        ]
      },
      { key: 'otherFees', subCategory: 'Sonstige Gebühren', label: { de: 'Sonstige Spesen', en: 'Other Fees', fr: 'Autres frais', it: 'Altre spese' }, visible: true }
    ],
    dividend: [
      {
        key: 'withholdingTax',
        subCategory: 'Imposta sostitutiva',
        label: { de: 'Imposta sostitutiva (26 %) / QSt', en: 'Withholding Tax (26%)', fr: 'Impôt substitutif (26 %)', it: 'Imposta sostitutiva (26%)' },
        visible: true,
        presets: [
          { label: '0%', rate: 0 },
          { label: '12.5% BTP', rate: 0.125 },
          { label: '26% IT', rate: 0.26 }
        ]
      },
      { key: 'otherFees', subCategory: 'Sonstige Gebühren', label: { de: 'Bankspesen', en: 'Bank Fees', fr: 'Frais bancaires', it: 'Spese bancarie' }, visible: true }
    ]
  },
  taxRules: {
    capitalGainsTaxRate: 0.26,
    govBondTaxRate: 0.125,
    dividendWithholdingDefault: 0.26,
    bolloRateAnnual: 0.002,
    allowanceSingle: 0,
    allowanceMarried: 0,
    hasWealthTax: true,
    transactionTax: {
      enabled: true,
      onBuy: true,
      onSell: false,
      domesticRate: 0.001,
      foreignRate: 0,
      name: { de: 'Italienische IFTT (Tobin Tax)', en: 'Italian IFTT (Tobin Tax)', fr: 'IFTT italienne', it: 'Tobin Tax (IFTT)' }
    }
  },
  brokerPresets: [
    { id: 'broker_it', label: { de: 'IT Broker (Directa/Fineco 5 €)', en: 'IT Broker (Directa/Fineco €5)', fr: 'Courtier IT (5 €)', it: 'Broker IT (Directa/Fineco 5 €)' }, profile: { instituteType: 'broker', tradingAllowed: true, feeCurrency: 'EUR', minFee: 5, feePercent: 0.19, maxFee: 19, stampDutyCH: false, fxSpreadPercent: 0.25, minOrderVolume: 1000 } },
    { id: 'bank_it', label: { de: 'IT Bank (15+ €)', en: 'IT Bank (€15+)', fr: 'Banque IT (15+ €)', it: 'Banca tradizionale IT (15+ €)' }, profile: { instituteType: 'bank', tradingAllowed: true, feeCurrency: 'EUR', minFee: 15, feePercent: 0.4, maxFee: 120, stampDutyCH: false, fxSpreadPercent: 0.75, minOrderVolume: 2000 } },
    { id: 'readonly', label: { de: 'Fondo Pensione (Read-Only)', en: 'Pension (Read-Only)', fr: 'Prévoyance (Lecture seule)', it: 'Fondo Pensione (Sola lettura)' }, profile: { instituteType: 'pension_readonly', tradingAllowed: false, feeCurrency: 'EUR', minFee: 0, feePercent: 0, maxFee: 0, stampDutyCH: false, fxSpreadPercent: 0, minOrderVolume: 0 } }
  ],
  tradingGuard: {
    id: 'it_minusvalenze',
    minHoldingDays: 0,
    washSaleDays: 0,
    label: { de: 'IT 26 % Imposta & Minusvalenze-Hinweis', en: 'IT 26% Tax & Loss-Offset Guard', fr: 'Garde fiscale IT (26 % & Bollo)', it: 'Guardia fiscale IT (26% & Minusvalenze)' },
    promptInstruction: {
      de: 'Italienischer Steuer-Hinweis AKTIV: Berücksichtige 26 % Imposta sostitutiva (12.5 % auf White-List-Staatsanleihen), 0.2 % Imposta di bollo p.a. sowie dass ETF-Gewinne in Italien nicht mit Minusvalenze verrechnet werden können.',
      en: 'Italian Tax Guard ACTIVE: Account for 26% Imposta sostitutiva (12.5% on white-list govt bonds), 0.2% annual Bollo, and note that UCITS ETF gains cannot offset Minusvalenze.'
    }
  },
  reportLabels: {
    pensionMenuKey: 'repPension_IT',
    pensionMenu: { de: 'Fondo Pensione & PIP', en: 'Fondo Pensione & PIP', fr: 'Fondo Pensione & PIP', it: 'Performance Fondo Pensione & PIP' },
    pensionTitle: { de: 'Fondo Pensione Performance', en: 'Fondo Pensione Performance', fr: 'Performance Fondo Pensione', it: 'Performance Fondo Pensione' },
    pensionSub: { de: 'INPS, Fondo Pensione & PIP', en: 'INPS, Fondo Pensione & PIP', fr: 'INPS, Fondo Pensione & PIP', it: 'INPS, Fondo Pensione & PIP' },
    taxMenuKey: 'repTax',
    taxMenu: { de: 'Steuerreport (31.12.)', en: 'Tax Report (Dec 31)', fr: 'Rapport fiscal (31.12)', it: 'Report fiscale (31.12)' },
    taxSub: { de: 'Imposta sostitutiva (26 %) & Bollo (IT)', en: 'Imposta sostitutiva (26%) & Bollo (IT)', fr: 'Imposta sostitutiva (26 %) & Bollo (IT)', it: 'Imposta sostitutiva (26%) & Bollo (IT)' },
    chartTitle: { de: 'Historischer Verlauf INPS & Fondo Pensione', en: 'Historical Development INPS & Fondo Pensione', fr: 'Évolution historique INPS & Fondo Pensione', it: 'Andamento storico INPS & Fondo Pensione' },
    series1: { de: 'INPS / TFR', en: 'INPS / TFR', fr: 'INPS / TFR', it: 'INPS / TFR' },
    series2: { de: 'Fondo Pensione / PIP', en: 'Fondo Pensione / PIP', fr: 'Fondo Pensione / PIP', it: 'Fondo Pensione / PIP' },
    col1Short: { de: 'INPS', en: 'INPS', fr: 'INPS', it: 'INPS' },
    col2Short: { de: 'FP/PIP', en: 'FP/PIP', fr: 'FP/PIP', it: 'FP/PIP' },
    macroPension: { de: 'Vorsorge (Fondo Pensione)', en: 'Pension (Fondo Pensione)', fr: 'Prévoyance (Fondo Pensione)', it: 'Previdenza (Fondo Pensione)' }
  },
  piiPatterns: [
    { id: 'it_cf', label: 'Codice Fiscale', regex: '\\b[A-Z]{6}\\d{2}[A-Z]\\d{2}[A-Z]\\d{3}[A-Z]\\b' }
  ]
};

module.exports = packIT;
