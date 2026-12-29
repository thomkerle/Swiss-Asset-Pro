/**
 * @file pack_us.js
 * @description Länder-Pack USA (US) für FinBundle Pro RC10 — 401(k)/403(b),
 * Traditional & Roth IRA (+ Catch-up 50+), Short- vs. Long-Term Capital Gains (>1J),
 * 30-Tage Wash-Sale Rule & SEC/FINRA Fees.
 */

const packUS = {
  code: 'US',
  flag: '🇺🇸',
  name: {
    de: 'Vereinigte Staaten (USA)',
    en: 'United States (US)',
    fr: 'États-Unis (US)',
    it: 'Stati Uniti (US)'
  },
  defaultCurrency: 'USD',
  retirementAge: 67,
  locale: { de: 'en-US', en: 'en-US', fr: 'en-US', it: 'en-US' },
  taxYear: {
    type: 'calendar',
    startMonth: 1,
    startDay: 1,
    endMonth: 12,
    endDay: 31,
    label: { de: 'Kalenderjahr (01.01.–31.12.)', en: 'Calendar Year (Jan 1 – Dec 31)', fr: 'Année civile (01.01–31.12)', it: 'Anno solare (01.01–31.12)' }
  },
  summary: {
    de: '401(k) ($24\'500 in 2026 / $25\'500 in 2027) + IRA/Roth ($7\'500, +Catch-up 50+), Short- vs. Long-Term Capital Gains (>1J), 30-Tage Wash-Sale Rule & $0-Brokerage.',
    en: '401(k) ($24,500 in 2026 / $25,500 in 2027) + Trad./Roth IRA ($7,500 + 50+ catch-up), Long-Term Capital Gains (>1Y), 30-day Wash-Sale rule & SEC/FINRA fees.',
    fr: '401(k) ($24\'500 en 2026) + IRA/Roth ($7\'500 + catch-up 50+), Long-Term Capital Gains (>1 an) & règle Wash-Sale 30 jours.',
    it: '401(k) ($24\'500 nel 2026) + IRA/Roth ($7\'500 + catch-up 50+), Long-Term Capital Gains (>1 anno) e regola Wash-Sale 30 giorni.'
  },
  assetClassLabels: {
    pension_cash: { de: '401(k) / 403(b) Plan', en: '401(k) / 403(b) Plan', fr: 'Plan 401(k) / 403(b)', it: 'Piano 401(k) / 403(b)' },
    pension_3a_cash: { de: 'HSA / Retirement Cash', en: 'HSA / Retirement Cash', fr: 'HSA / Liquidités retraite', it: 'HSA / Liquidità pensione' },
    pension_3a_fund: { de: 'Roth IRA (Steuerfrei)', en: 'Roth IRA (Tax-Free)', fr: 'Roth IRA (Exonéré)', it: 'Roth IRA (Esentasse)' },
    pension_3a_managed: { de: 'Traditional IRA / Rollover IRA', en: 'Traditional / Rollover IRA', fr: 'Traditional / Rollover IRA', it: 'Traditional / Rollover IRA' },
    pension_fund: { de: '401(k) Target-Date / Index Funds', en: '401(k) Investment Funds', fr: 'Fonds 401(k)', it: 'Fondi 401(k)' }
  },
  pension: {
    systemName: { de: 'US Retirement System (401(k) & Traditional / Roth IRA)', en: 'US Retirement System (401(k) & Traditional / Roth IRA)', fr: 'Système américain (401(k) & IRA)', it: 'Sistema pensionistico USA (401(k) & IRA)' },
    supportsBuyIn: false,
    employmentOptions: [
      { id: 'under_50', label: { de: 'Unter 50 Jahre (Standard-Limit)', en: 'Under Age 50 (Standard)', fr: 'Moins de 50 ans (Standard)', it: 'Sotto i 50 anni (Standard)' } },
      { id: 'age_50_plus', label: { de: '50+ Jahre (inkl. Catch-up)', en: 'Age 50+ (incl. Catch-up)', fr: '50 ans et + (avec Catch-up)', it: '50+ anni (con Catch-up)' } },
      { id: 'age_60_63', label: { de: '60–63 Jahre (Super Catch-up 401k)', en: 'Age 60–63 (Super Catch-up 401k)', fr: '60–63 ans (Super Catch-up)', it: '60–63 anni (Super Catch-up)' } }
    ],
    buckets: [
      {
        id: '401k',
        name: { de: '401(k) / 403(b) Elective Deferral', en: '401(k) / 403(b) Limit', fr: 'Plafond 401(k) / 403(b)', it: 'Limite 401(k) / 403(b)' },
        assetClasses: ['pension_cash', 'pension_fund'],
        currency: 'USD',
        limitsByYear: {
          2025: { under_50: 23500, age_50_plus: 31000, age_60_63: 34750, employed: 23500, selfEmployedCap: 70000 },
          2026: { under_50: 24500, age_50_plus: 32500, age_60_63: 35750, employed: 24500, selfEmployedCap: 72000 },
          2027: { under_50: 25500, age_50_plus: 33500, age_60_63: 36750, employed: 25500, selfEmployedCap: 74000 }
        }
      },
      {
        id: 'ira',
        name: { de: 'Traditional & Roth IRA', en: 'Traditional & Roth IRA', fr: 'Traditional & Roth IRA', it: 'Traditional & Roth IRA' },
        assetClasses: ['pension_3a_cash', 'pension_3a_fund', 'pension_3a_managed'],
        currency: 'USD',
        limitsByYear: {
          2025: { under_50: 7000, age_50_plus: 8000, age_60_63: 8000, employed: 7000, selfEmployedCap: 7000 },
          2026: { under_50: 7500, age_50_plus: 8600, age_60_63: 8600, employed: 7500, selfEmployedCap: 7500 },
          2027: { under_50: 7500, age_50_plus: 8600, age_60_63: 8600, employed: 7500, selfEmployedCap: 7500 }
        }
      }
    ]
  },
  tradeCosts: {
    buy: [
      { key: 'courtage', subCategory: 'Commission', label: { de: 'Broker Commission ($0 Standard)', en: 'Broker Commission', fr: 'Commission', it: 'Commissione broker' }, visible: true },
      { key: 'stampDuty', subCategory: 'Transaction Tax', label: { de: 'Transaction Tax', en: 'Transaction Tax', fr: 'Taxe', it: 'Tassa' }, visible: false },
      { key: 'otherFees', subCategory: 'ADR / Regulatory Fee', label: { de: 'ADR / ECN / Sonstige Gebühr', en: 'ADR / ECN / Other Fee', fr: 'Frais ADR / ECN', it: 'Spese ADR / ECN' }, visible: true }
    ],
    sell: [
      { key: 'courtage', subCategory: 'Commission', label: { de: 'Broker Commission', en: 'Broker Commission', fr: 'Commission', it: 'Commissione broker' }, visible: true },
      { key: 'stampDuty', subCategory: 'SEC / FINRA TAF Fee', label: { de: 'SEC / FINRA Regulatory Fee', en: 'SEC / FINRA Fee', fr: 'Frais SEC / FINRA', it: 'Commissione SEC / FINRA' }, visible: true },
      { key: 'otherFees', subCategory: 'Sonstige Gebühren', label: { de: 'Sonstige Gebühren', en: 'Other Fees', fr: 'Autres frais', it: 'Altre spese' }, visible: true }
    ],
    dividend: [
      {
        key: 'withholdingTax',
        subCategory: 'Foreign / Backup Withholding',
        label: { de: 'Quellensteuer (Foreign WHT)', en: 'Foreign / Backup Withholding Tax', fr: 'Retenue à la source', it: 'Ritenuta alla fonte' },
        visible: true,
        presets: [
          { label: '0% US', rate: 0 },
          { label: '15% Foreign', rate: 0.15 },
          { label: '24% Backup', rate: 0.24 }
        ]
      },
      { key: 'otherFees', subCategory: 'ADR Pass-Through Fee', label: { de: 'ADR Gebühr', en: 'ADR Pass-Through Fee', fr: 'Frais ADR', it: 'Spese ADR' }, visible: true }
    ]
  },
  taxRules: {
    capitalGainsTaxRate: 0.15, // Long-term typical bracket (0% / 15% / 20%)
    shortTermHoldingDays: 365,
    dividendWithholdingDefault: 0,
    allowanceSingle: 0,
    allowanceMarried: 0,
    hasWealthTax: false,
    transactionTax: { enabled: false, onBuy: false, onSell: false, domesticRate: 0, foreignRate: 0, name: { de: 'SEC/FINRA Mikrogebühr', en: 'SEC/FINRA Fee', fr: 'Frais SEC/FINRA', it: 'Spese SEC/FINRA' } }
  },
  brokerPresets: [
    { id: 'broker_us', label: { de: 'US Broker ($0 Fidelity/Schwab/IBKR)', en: 'US $0 Commission Broker', fr: 'Courtier US ($0)', it: 'Broker US ($0)' }, profile: { instituteType: 'broker', tradingAllowed: true, feeCurrency: 'USD', minFee: 0, feePercent: 0, maxFee: 1, stampDutyCH: false, fxSpreadPercent: 0.05, minOrderVolume: 100 } },
    { id: 'advisor_us', label: { de: 'Full-Service Wealth Bank ($25)', en: 'Full-Service Bank ($25)', fr: 'Banque privée US ($25)', it: 'Banca US ($25)' }, profile: { instituteType: 'bank', tradingAllowed: true, feeCurrency: 'USD', minFee: 25, feePercent: 0.25, maxFee: 150, stampDutyCH: false, fxSpreadPercent: 0.5, minOrderVolume: 2000 } },
    { id: 'readonly', label: { de: '401(k) / IRA (Read-Only)', en: '401(k) / IRA (Read-Only)', fr: '401(k) / IRA (Lecture seule)', it: '401(k) / IRA (Sola lettura)' }, profile: { instituteType: 'pension_readonly', tradingAllowed: false, feeCurrency: 'USD', minFee: 0, feePercent: 0, maxFee: 0, stampDutyCH: false, fxSpreadPercent: 0, minOrderVolume: 0 } }
  ],
  tradingGuard: {
    id: 'us_wash_sale_ltcg',
    minHoldingDays: 366,
    washSaleDays: 30,
    label: { de: 'US 1-Jahr Long-Term Capital Gains & 30d Wash-Sale Wächter', en: 'US 1-Year LTCG & 30-Day Wash-Sale Guard', fr: 'Garde US LTCG 1 an & Wash-Sale 30j', it: 'Guardia US LTCG 1 anno & Wash-Sale 30gg' },
    promptInstruction: {
      de: 'US Steuer-Wächter AKTIV: Warne bei Verkäufen von Positionen mit Gewinn und holdingDays <= 365 (Short-Term Capital Gains zum Einkommenssteuersatz statt Long-Term 0/15/20 %) sowie bei Verlustverkäufen wegen der 30-Tage Wash-Sale Rule.',
      en: 'US Tax Guard ACTIVE: Explicitly warn on profitable sales with holdingDays <= 365 (taxed as Short-Term ordinary income vs. preferential Long-Term Capital Gains > 1 year) and warn on loss sales regarding the 30-day Wash-Sale rule.'
    }
  },
  reportLabels: {
    pensionMenuKey: 'repPension_US',
    pensionMenu: { de: '401(k) & IRA Performance', en: '401(k) & IRA Performance', fr: 'Performance 401(k) & IRA', it: 'Performance 401(k) & IRA' },
    pensionTitle: { de: '401(k) & IRA Performance', en: '401(k) & IRA Performance', fr: 'Performance 401(k) & IRA', it: 'Performance 401(k) & IRA' },
    pensionSub: { de: '401(k) & Traditional / Roth IRA (US)', en: '401(k) & Traditional / Roth IRA (US)', fr: '401(k) & Traditional / Roth IRA (US)', it: '401(k) & Traditional / Roth IRA (US)' },
    taxMenuKey: 'repTax_US',
    taxMenu: { de: 'Steuerreport (31.12. / 1099)', en: 'Tax Report (Dec 31 / 1099)', fr: 'Rapport fiscal (31.12 / 1099)', it: 'Report fiscale (31.12 / 1099)' },
    taxSub: { de: 'Form 1099-DIV / INT & Capital Gains (US)', en: 'Form 1099-DIV / INT & Capital Gains (US)', fr: 'Form 1099-DIV / INT & plus-values (US)', it: 'Form 1099-DIV / INT & Capital Gains (US)' },
    chartTitle: { de: 'Historischer Verlauf 401(k) & IRA', en: 'Historical Development 401(k) & IRA', fr: 'Évolution historique 401(k) & IRA', it: 'Andamento storico 401(k) & IRA' },
    series1: { de: '401(k) / 403(b)', en: '401(k) / 403(b)', fr: '401(k) / 403(b)', it: '401(k) / 403(b)' },
    series2: { de: 'Traditional / Roth IRA', en: 'Traditional / Roth IRA', fr: 'Traditional / Roth IRA', it: 'Traditional / Roth IRA' },
    col1Short: { de: '401(k)', en: '401(k)', fr: '401(k)', it: '401(k)' },
    col2Short: { de: 'IRA', en: 'IRA', fr: 'IRA', it: 'IRA' },
    macroPension: { de: 'Vorsorge (401k & IRA)', en: 'Retirement (401k & IRA)', fr: 'Retraite (401k & IRA)', it: 'Previdenza (401k & IRA)' }
  },
  piiPatterns: [
    { id: 'us_ssn', label: 'US SSN', regex: '\\b\\d{3}-\\d{2}-\\d{4}\\b' }
  ]
};

module.exports = packUS;
