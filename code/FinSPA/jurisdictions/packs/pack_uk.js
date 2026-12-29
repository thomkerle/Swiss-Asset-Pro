/**
 * @file pack_uk.js
 * @description Länder-Pack Vereinigtes Königreich (UK) für FinBundle Pro RC10 —
 * Steuerjahr 06.04.–05.04., ISA (£20'000), SIPP (£60'000 + 3J Carry-Forward),
 * 0.5% SDRT Stamp Duty, Dividend/CGT Allowances & 30-Tage Bed-&-Breakfast-Regel.
 */

const packUK = {
  code: 'UK',
  flag: '🇬🇧',
  name: {
    de: 'Vereinigtes Königreich',
    en: 'United Kingdom',
    fr: 'Royaume-Uni',
    it: 'Regno Unito'
  },
  defaultCurrency: 'GBP',
  retirementAge: 67,
  locale: { de: 'en-GB', en: 'en-GB', fr: 'en-GB', it: 'en-GB' },
  taxYear: {
    type: 'uk_april6', // 6 April YYYY - 5 April YYYY+1
    startMonth: 4,
    startDay: 6,
    endMonth: 4,
    endDay: 5,
    label: { de: 'UK-Steuerjahr (06.04.–05.04.)', en: 'UK Tax Year (6 Apr – 5 Apr)', fr: 'Année fiscale UK (06.04–05.04)', it: 'Anno fiscale UK (06.04–05.04)' }
  },
  summary: {
    de: 'Steuerjahr 06.04.–05.04., ISA (£20\'000), SIPP/Pension (£60\'000 + 3J Carry-Forward), 0.5 % SDRT Stamp Duty, £500 Div.- & £3\'000 CGT-Freibetrag, 30d Bed-&-Breakfast.',
    en: 'Tax year 6 Apr–5 Apr, ISA (£20,000), SIPP/Pension (£60,000 + 3Y carry-forward), 0.5% SDRT Stamp Duty, £500 dividend & £3,000 CGT allowance, 30-day Bed & Breakfast.',
    fr: 'Année fiscale 06.04–05.04, ISA (£20\'000), SIPP (£60\'000), 0.5 % SDRT Stamp Duty, abattements dividendes £500 & CGT £3\'000.',
    it: 'Anno fiscale 06.04–05.04, ISA (£20\'000), SIPP (£60\'000), 0.5% SDRT Stamp Duty, franchigie dividendi £500 e CGT £3\'000.'
  },
  assetClassLabels: {
    pension_cash: { de: 'Workplace Pension (UK)', en: 'Workplace Pension', fr: 'Workplace Pension (UK)', it: 'Workplace Pension (UK)' },
    pension_3a_cash: { de: 'Cash ISA (Steuerfrei)', en: 'Cash ISA (Tax-Free)', fr: 'Cash ISA (Exonéré)', it: 'Cash ISA (Esentasse)' },
    pension_3a_fund: { de: 'Stocks & Shares ISA', en: 'Stocks & Shares ISA', fr: 'Stocks & Shares ISA', it: 'Stocks & Shares ISA' },
    pension_3a_managed: { de: 'SIPP (Self-Invested Pension)', en: 'SIPP (Personal Pension)', fr: 'SIPP (Pension personnelle)', it: 'SIPP (Pensione personale)' },
    pension_fund: { de: 'Lifetime ISA / Pension Fund', en: 'Lifetime ISA / Pension Fund', fr: 'Lifetime ISA / Fonds pension', it: 'Lifetime ISA / Fondo pensione' }
  },
  pension: {
    systemName: { de: 'UK ISA & SIPP / Workplace Pension', en: 'UK ISA & SIPP / Workplace Pension', fr: 'Système britannique ISA & SIPP', it: 'Sistema britannico ISA & SIPP' },
    supportsBuyIn: true,
    buyInMaxLookbackYears: 3, // 3-year pension annual allowance carry forward
    employmentOptions: [
      { id: 'employed', label: { de: 'Standard (£60\'000 SIPP + £20\'000 ISA)', en: 'Standard (£60,000 SIPP + £20,000 ISA)', fr: 'Standard (£60\'000 SIPP + £20\'000 ISA)', it: 'Standard (£60\'000 SIPP + £20\'000 ISA)' } },
      { id: 'tapered', label: { de: 'Hoheinkommen (Tapered Allowance £10\'000+)', en: 'High Earner (Tapered £10,000+)', fr: 'Haut revenu (Tapered £10\'000+)', it: 'Reddito elevato (Tapered £10\'000+)' } }
    ],
    buckets: [
      {
        id: 'isa',
        name: { de: 'ISA Allowance (Steuerfrei)', en: 'ISA Annual Allowance', fr: 'Plafond ISA annuel', it: 'Limite annuo ISA' },
        assetClasses: ['pension_3a_cash', 'pension_3a_fund'],
        currency: 'GBP',
        limitsByYear: {
          2025: { employed: 20000, tapered: 20000, selfEmployedCap: 20000 },
          2026: { employed: 20000, tapered: 20000, selfEmployedCap: 20000 },
          2027: { employed: 20000, tapered: 20000, selfEmployedCap: 20000 }
        }
      },
      {
        id: 'sipp',
        name: { de: 'SIPP / Pension Allowance', en: 'SIPP / Pension Allowance', fr: 'Plafond SIPP / Pension', it: 'Limite SIPP / Pensione' },
        assetClasses: ['pension_3a_managed', 'pension_fund'],
        currency: 'GBP',
        limitsByYear: {
          2025: { employed: 60000, tapered: 10000, selfEmployedCap: 60000 },
          2026: { employed: 60000, tapered: 10000, selfEmployedCap: 60000 },
          2027: { employed: 60000, tapered: 10000, selfEmployedCap: 60000 }
        }
      }
    ]
  },
  tradeCosts: {
    buy: [
      { key: 'courtage', subCategory: 'Dealing Charge', label: { de: 'Dealing Charge / Kommission', en: 'Dealing Charge', fr: 'Frais de courtage', it: 'Commissione' }, visible: true },
      {
        key: 'stampDuty',
        subCategory: 'UK SDRT Stamp Duty',
        label: { de: 'UK SDRT Stamp Duty (0.5 %)', en: 'UK SDRT Stamp Duty (0.5%)', fr: 'UK SDRT Stamp Duty (0.5 %)', it: 'UK SDRT Stamp Duty (0.5%)' },
        visible: true,
        presets: [
          { label: '0% (ETF/US)', rate: 0 },
          { label: '0.5% UK Equity', rate: 0.005 }
        ]
      },
      { key: 'otherFees', subCategory: 'PTM Levy / FX Fee', label: { de: 'PTM Levy / FX-Gebühr', en: 'PTM Levy / FX Fee', fr: 'PTM Levy / FX', it: 'PTM Levy / Cambio FX' }, visible: true }
    ],
    sell: [
      { key: 'courtage', subCategory: 'Dealing Charge', label: { de: 'Dealing Charge / Kommission', en: 'Dealing Charge', fr: 'Frais de courtage', it: 'Commissione' }, visible: true },
      { key: 'stampDuty', subCategory: 'Stamp Duty', label: { de: 'Stamp Duty', en: 'Stamp Duty', fr: 'Stamp Duty', it: 'Stamp Duty' }, visible: false },
      { key: 'otherFees', subCategory: 'PTM Levy / FX Fee', label: { de: 'PTM Levy / FX-Gebühr', en: 'PTM Levy / FX Fee', fr: 'PTM Levy / FX', it: 'PTM Levy / Cambio FX' }, visible: true }
    ],
    dividend: [
      {
        key: 'withholdingTax',
        subCategory: 'Withholding Tax',
        label: { de: 'Quellensteuer (Ausland)', en: 'Foreign Withholding Tax', fr: 'Retenue source étrangère', it: 'Ritenuta estera' },
        visible: true,
        presets: [
          { label: '0% UK/ISA', rate: 0 },
          { label: '15% US W-8BEN', rate: 0.15 },
          { label: '30% US Raw', rate: 0.30 }
        ]
      },
      { key: 'otherFees', subCategory: 'Sonstige Gebühren', label: { de: 'FX / Bankspesen', en: 'FX / Platform Fees', fr: 'Frais plateforme', it: 'Spese piattaforma' }, visible: true }
    ]
  },
  taxRules: {
    capitalGainsTaxRate: 0.24, // Higher rate CGT (basic 18%)
    dividendWithholdingDefault: 0,
    dividendAllowance: 500,
    cgtAllowance: 3000,
    allowanceSingle: 3000,
    allowanceMarried: 6000,
    hasWealthTax: false,
    transactionTax: {
      enabled: true,
      onBuy: true,
      onSell: false,
      domesticRate: 0.005,
      foreignRate: 0,
      name: { de: 'UK SDRT Stamp Duty (0.5 %)', en: 'UK SDRT Stamp Duty (0.5%)', fr: 'UK SDRT Stamp Duty (0.5 %)', it: 'UK SDRT Stamp Duty (0.5%)' }
    }
  },
  brokerPresets: [
    { id: 'broker_uk', label: { de: 'UK Broker (T212 / IBKR £0–3)', en: 'UK Low-Cost Broker (£0–3)', fr: 'Courtier UK (£0–3)', it: 'Broker UK (£0–3)' }, profile: { instituteType: 'broker', tradingAllowed: true, feeCurrency: 'GBP', minFee: 1, feePercent: 0.05, maxFee: 5, stampDutyCH: false, fxSpreadPercent: 0.15, minOrderVolume: 250 } },
    { id: 'platform_uk', label: { de: 'UK Plattform (HL / AJ Bell £5–12)', en: 'UK Platform (HL / AJ Bell £5–12)', fr: 'Plateforme UK (£5–12)', it: 'Piattaforma UK (£5–12)' }, profile: { instituteType: 'bank', tradingAllowed: true, feeCurrency: 'GBP', minFee: 11.95, feePercent: 0, maxFee: 11.95, stampDutyCH: false, fxSpreadPercent: 1.0, minOrderVolume: 1000 } },
    { id: 'readonly', label: { de: 'Workplace Pension (Read-Only)', en: 'Workplace Pension (Read-Only)', fr: 'Pension (Lecture seule)', it: 'Pensione (Sola lettura)' }, profile: { instituteType: 'pension_readonly', tradingAllowed: false, feeCurrency: 'GBP', minFee: 0, feePercent: 0, maxFee: 0, stampDutyCH: false, fxSpreadPercent: 0, minOrderVolume: 0 } }
  ],
  tradingGuard: {
    id: 'uk_bed_breakfast',
    minHoldingDays: 0,
    washSaleDays: 30,
    label: { de: 'UK 30-Tage Bed-&-Breakfast & £3\'000 CGT-Wächter', en: 'UK 30-Day Bed & Breakfast & £3,000 CGT Guard', fr: 'Garde UK Bed & Breakfast 30j & CGT £3\'000', it: 'Guardia UK 30gg Bed & Breakfast & CGT £3\'000' },
    promptInstruction: {
      de: 'UK Steuer-Wächter AKTIV: Beachte die 30-Tage Bed-&-Breakfast-Regel (Rückkauf innerhalb 30 Tagen), den £3\'000 CGT-Freibetrag, 0.5 % SDRT Stamp Duty auf UK-Aktienkäufe sowie steuerfreies Wachstum im ISA/SIPP.',
      en: 'UK Tax Guard ACTIVE: Account for the 30-day Bed & Breakfast share-matching rule, £3,000 annual CGT allowance, £500 dividend allowance, 0.5% SDRT on UK equity purchases, and tax-free ISA/SIPP wrappers.'
    }
  },
  reportLabels: {
    pensionMenuKey: 'repPension_UK',
    pensionMenu: { de: 'ISA & SIPP Performance', en: 'ISA & SIPP Performance', fr: 'Performance ISA & SIPP', it: 'Performance ISA & SIPP' },
    pensionTitle: { de: 'ISA & SIPP Performance', en: 'ISA & SIPP Performance', fr: 'Performance ISA & SIPP', it: 'Performance ISA & SIPP' },
    pensionSub: { de: 'Workplace Pension, ISA & SIPP (UK)', en: 'Workplace Pension, ISA & SIPP (UK)', fr: 'Workplace Pension, ISA & SIPP (UK)', it: 'Workplace Pension, ISA & SIPP (UK)' },
    taxMenuKey: 'repTax_UK',
    taxMenu: { de: 'Steuerreport (05.04. UK)', en: 'Tax Report (5 Apr UK)', fr: 'Rapport fiscal (05.04 UK)', it: 'Report fiscale (05.04 UK)' },
    taxSub: { de: 'UK-Steuerjahr (06.04.–05.04.) & Freibeträge', en: 'UK Tax Year (6 Apr – 5 Apr) & Allowances', fr: 'Année fiscale UK (06.04–05.04) & abattements', it: 'Anno fiscale UK (06.04–05.04) & franchigie' },
    chartTitle: { de: 'Historischer Verlauf Workplace Pension, ISA & SIPP', en: 'Historical Development Workplace Pension, ISA & SIPP', fr: 'Évolution historique Workplace Pension, ISA & SIPP', it: 'Andamento storico Workplace Pension, ISA & SIPP' },
    series1: { de: 'Workplace Pension', en: 'Workplace Pension', fr: 'Workplace Pension', it: 'Workplace Pension' },
    series2: { de: 'ISA & SIPP', en: 'ISA & SIPP', fr: 'ISA & SIPP', it: 'ISA & SIPP' },
    col1Short: { de: 'WP', en: 'WP', fr: 'WP', it: 'WP' },
    col2Short: { de: 'ISA/SIPP', en: 'ISA/SIPP', fr: 'ISA/SIPP', it: 'ISA/SIPP' },
    macroPension: { de: 'Vorsorge (ISA & SIPP)', en: 'Retirement (ISA & SIPP)', fr: 'Prévoyance (ISA & SIPP)', it: 'Previdenza (ISA & SIPP)' }
  },
  piiPatterns: [
    { id: 'uk_nino', label: 'UK NINO', regex: '\\b[A-CEGHJ-PR-TW-Z]{2}\\s?\\d{2}\\s?\\d{2}\\s?\\d{2}\\s?[A-D]\\b' }
  ]
};

module.exports = packUK;
