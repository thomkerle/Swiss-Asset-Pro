/**
 * @file pack_fr.js
 * @description Länder-Pack Frankreich (FR) für FinBundle Pro RC10 — PER, PEA (150k €),
 * Assurance-Vie, PFU Flat Tax 30% & französische TTF.
 */

const packFR = {
  code: 'FR',
  flag: '🇫🇷',
  name: {
    de: 'Frankreich',
    en: 'France',
    fr: 'France',
    it: 'Francia'
  },
  defaultCurrency: 'EUR',
  retirementAge: 64,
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
    de: 'Retraite / PER (10 % Einkommen, PASS-Plafond), PEA (150\'000 € Einzahlungslimit, 5J Haltefrist), PFU Flat Tax 30 % & frz. TTF (0.3 % / 0.4 %).',
    en: 'Retraite / PER (10% income cap), PEA (€150,000 deposit cap, 5Y holding rule), 30% PFU Flat Tax & French FTT.',
    fr: 'Retraite / PER (10 % du revenu, plafond PASS), PEA (plafond 150\'000 €, 5 ans), PFU Flat Tax 30 % & TTF française.',
    it: 'Retraite / PER (10% reddito), PEA (tetto 150\'000 €, 5 anni), PFU Flat Tax 30% & TTF francese.'
  },
  assetClassLabels: {
    pension_cash: { de: 'Retraite de base / AGIRC-ARRCO', en: 'State & AGIRC-ARRCO Pension', fr: 'Retraite de base / AGIRC-ARRCO', it: 'Pensione statale / AGIRC-ARRCO' },
    pension_3a_cash: { de: 'Livret / PER Fonds Euros', en: 'PER Euro Fund / Savings', fr: 'PER Fonds Euros / Épargne', it: 'PER Fondo Euro' },
    pension_3a_fund: { de: 'PEA (Plan d\'Épargne en Actions)', en: 'PEA Equity Savings Plan', fr: 'PEA (Plan d\'Épargne en Actions)', it: 'PEA (Piano Risparmio Azioni)' },
    pension_3a_managed: { de: 'PER (Plan d\'Épargne Retraite)', en: 'PER Retirement Plan', fr: 'PER (Plan d\'Épargne Retraite)', it: 'PER (Piano Pensione)' },
    pension_fund: { de: 'Assurance-Vie (Unités de compte)', en: 'Assurance-Vie Funds', fr: 'Assurance-Vie (UC)', it: 'Assurance-Vie' }
  },
  pension: {
    systemName: { de: 'Französisches Vorsorgesystem (PER & PEA)', en: 'French Retirement & Tax-Advantaged System (PER & PEA)', fr: 'Système français d\'épargne retraite (PER & PEA)', it: 'Sistema francese (PER & PEA)' },
    supportsBuyIn: true,
    buyInMaxLookbackYears: 3,
    employmentOptions: [
      { id: 'employed', label: { de: 'Angestellt (Salarié — 10 % Einkommen)', en: 'Employed (10% income, PASS cap)', fr: 'Salarié (10 % du revenu / PASS)', it: 'Dipendente (10% reddito)' } },
      { id: 'self_employed_no_pk', label: { de: 'Selbstständig (TNS — Madelin/PER)', en: 'Self-Employed (TNS)', fr: 'Indépendant (TNS)', it: 'Indipendente (TNS)' } }
    ],
    buckets: [
      {
        id: 'per',
        name: { de: 'PER (Jahres-Plafond)', en: 'PER Annual Cap', fr: 'Plafond PER annuel', it: 'Tetto annuo PER' },
        assetClasses: ['pension_3a_cash', 'pension_3a_managed'],
        currency: 'EUR',
        limitsByYear: {
          2025: { employed: 37094, minFloor: 4637, selfEmployedCap: 87135, selfEmployedRate: 0.10 },
          2026: { employed: 37680, minFloor: 4710, selfEmployedCap: 88911, selfEmployedRate: 0.10 },
          2027: { employed: 38400, minFloor: 4800, selfEmployedCap: 90600, selfEmployedRate: 0.10 }
        }
      },
      {
        id: 'pea',
        name: { de: 'PEA (Gesamt-Einzahlungslimit)', en: 'PEA Lifetime Deposit Cap', fr: 'PEA (Plafond versements)', it: 'PEA (Limite versamenti)' },
        assetClasses: ['pension_3a_fund'],
        isLifetimeCap: true,
        currency: 'EUR',
        limitsByYear: {
          2025: { employed: 150000, selfEmployedCap: 150000 },
          2026: { employed: 150000, selfEmployedCap: 150000 },
          2027: { employed: 150000, selfEmployedCap: 150000 }
        }
      }
    ]
  },
  tradeCosts: {
    buy: [
      { key: 'courtage', subCategory: 'Courtage', label: { de: 'Courtage / Frais de courtage', en: 'Brokerage Fee', fr: 'Frais de courtage', it: 'Commissione' }, visible: true },
      {
        key: 'stampDuty',
        subCategory: 'TTF (Taxe transactions financières)',
        label: { de: 'Frz. TTF (Finanztransaktionssteuer)', en: 'French FTT (TTF)', fr: 'TTF (Taxe transactions fin.)', it: 'TTF francese' },
        visible: true,
        presets: [
          { label: '0%', rate: 0 },
          { label: '0.3% FR', rate: 0.003 },
          { label: '0.4% FR', rate: 0.004 }
        ]
      },
      { key: 'otherFees', subCategory: 'Sonstige Gebühren', label: { de: 'Sonstige Gebühren', en: 'Other Fees', fr: 'Autres frais', it: 'Altre spese' }, visible: true }
    ],
    sell: [
      { key: 'courtage', subCategory: 'Courtage', label: { de: 'Courtage / Frais de courtage', en: 'Brokerage Fee', fr: 'Frais de courtage', it: 'Commissione' }, visible: true },
      { key: 'stampDuty', subCategory: 'TTF', label: { de: 'Steuer / Abgaben', en: 'Tax', fr: 'Taxes', it: 'Imposte' }, visible: false },
      { key: 'otherFees', subCategory: 'Sonstige Gebühren', label: { de: 'Sonstige Gebühren', en: 'Other Fees', fr: 'Autres frais', it: 'Altre spese' }, visible: true }
    ],
    dividend: [
      {
        key: 'withholdingTax',
        subCategory: 'PFU / Prélèvement forfaitaire',
        label: { de: 'PFU Flat Tax (30 %) / Quellensteuer', en: 'PFU Flat Tax (30%) / WHT', fr: 'PFU Flat Tax (30 %) / Source', it: 'PFU Flat Tax (30%)' },
        visible: true,
        presets: [
          { label: '0% PEA', rate: 0 },
          { label: '17.2% PS', rate: 0.172 },
          { label: '30% PFU', rate: 0.30 }
        ]
      },
      { key: 'otherFees', subCategory: 'Sonstige Gebühren', label: { de: 'Bankspesen', en: 'Bank Fees', fr: 'Frais bancaires', it: 'Spese bancarie' }, visible: true }
    ]
  },
  taxRules: {
    capitalGainsTaxRate: 0.30,
    dividendWithholdingDefault: 0.30,
    allowanceSingle: 0,
    allowanceMarried: 0,
    hasWealthTax: false,
    transactionTax: {
      enabled: true,
      onBuy: true,
      onSell: false,
      domesticRate: 0.004,
      foreignRate: 0,
      name: { de: 'Französische TTF', en: 'French FTT (TTF)', fr: 'Taxe sur les transactions financières (TTF)', it: 'TTF francese' }
    }
  },
  brokerPresets: [
    { id: 'broker_fr', label: { de: 'FR Online-Broker (Boursorama/Saxo)', en: 'FR Online Broker', fr: 'Courtier en ligne FR', it: 'Broker online FR' }, profile: { instituteType: 'broker', tradingAllowed: true, feeCurrency: 'EUR', minFee: 1.99, feePercent: 0.15, maxFee: 15, stampDutyCH: false, fxSpreadPercent: 0.25, minOrderVolume: 500 } },
    { id: 'bank_fr', label: { de: 'FR Filialbank (0.5 %)', en: 'FR Retail Bank (0.5%)', fr: 'Banque traditionnelle FR', it: 'Banca tradizionale FR' }, profile: { instituteType: 'bank', tradingAllowed: true, feeCurrency: 'EUR', minFee: 15, feePercent: 0.5, maxFee: 150, stampDutyCH: false, fxSpreadPercent: 0.8, minOrderVolume: 2000 } },
    { id: 'readonly', label: { de: 'PER / Retraite (Read-Only)', en: 'PER (Read-Only)', fr: 'PER / Retraite (Lecture seule)', it: 'PER (Sola lettura)' }, profile: { instituteType: 'pension_readonly', tradingAllowed: false, feeCurrency: 'EUR', minFee: 0, feePercent: 0, maxFee: 0, stampDutyCH: false, fxSpreadPercent: 0, minOrderVolume: 0 } }
  ],
  tradingGuard: {
    id: 'fr_pfu_pea',
    minHoldingDays: 0,
    washSaleDays: 0,
    label: { de: 'FR PFU (30 %) & PEA 5-Jahres-Hinweis', en: 'FR 30% PFU & 5-Year PEA Guard', fr: 'Garde fiscale FR (PFU 30 % & PEA 5 ans)', it: 'Guardia fiscale FR (PFU 30% & PEA)' },
    promptInstruction: {
      de: 'Französischer Steuer-Hinweis AKTIV: Berücksichtige die 30 % PFU Flat Tax (12.8 % IR + 17.2 % Sozialabgaben) auf CTO-Gewinne/Dividenden sowie die 5-Jahres-Haltefrist im PEA (kein Entnahme-Abfluss vor 5 Jahren).',
      en: 'French Tax Guard ACTIVE: Account for 30% PFU Flat Tax on standard brokerage gains/dividends and warn before withdrawals from a PEA younger than 5 years.'
    }
  },
  reportLabels: {
    pensionMenuKey: 'repPension_FR',
    pensionMenu: { de: 'PER & PEA Performance', en: 'PER & PEA Performance', fr: 'Performance PER & PEA', it: 'Performance PER & PEA' },
    pensionTitle: { de: 'PER & PEA Performance', en: 'PER & PEA Performance', fr: 'Performance PER & PEA', it: 'Performance PER & PEA' },
    pensionSub: { de: 'Retraite, PER & PEA', en: 'Retraite, PER & PEA', fr: 'Retraite, PER & PEA', it: 'Retraite, PER & PEA' },
    taxMenuKey: 'repTax',
    taxMenu: { de: 'Steuerreport (31.12.)', en: 'Tax Report (Dec 31)', fr: 'Rapport fiscal (31.12)', it: 'Report fiscale (31.12)' },
    taxSub: { de: 'PFU Flat Tax (30 %) & PEA (FR)', en: 'PFU Flat Tax (30%) & PEA (FR)', fr: 'PFU Flat Tax (30 %) & PEA (FR)', it: 'PFU Flat Tax (30%) & PEA (FR)' },
    chartTitle: { de: 'Historischer Verlauf Retraite, PER & PEA', en: 'Historical Development Retraite, PER & PEA', fr: 'Évolution historique Retraite, PER & PEA', it: 'Andamento storico Retraite, PER & PEA' },
    series1: { de: 'Retraite / AGIRC-ARRCO', en: 'Retraite / AGIRC-ARRCO', fr: 'Retraite / AGIRC-ARRCO', it: 'Retraite / AGIRC-ARRCO' },
    series2: { de: 'PER & PEA', en: 'PER & PEA', fr: 'PER & PEA', it: 'PER & PEA' },
    col1Short: { de: 'Retr.', en: 'Retr.', fr: 'Retr.', it: 'Retr.' },
    col2Short: { de: 'PER/PEA', en: 'PER/PEA', fr: 'PER/PEA', it: 'PER/PEA' },
    macroPension: { de: 'Vorsorge (PER & PEA)', en: 'Retirement (PER & PEA)', fr: 'Prévoyance (PER & PEA)', it: 'Previdenza (PER & PEA)' }
  },
  piiPatterns: [
    { id: 'fr_nir', label: 'FR NIR', regex: '\\b[12]\\s?\\d{2}\\s?(?:0[1-9]|1[0-2])\\s?\\d{2}\\s?\\d{3}\\s?\\d{3}\\s?\\d{2}\\b' }
  ]
};

module.exports = packFR;
