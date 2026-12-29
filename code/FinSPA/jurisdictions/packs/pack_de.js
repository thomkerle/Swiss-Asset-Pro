/**
 * @file pack_de.js
 * @description Länder-Pack Deutschland (DE) für FinBundle Pro RC10 — GRV/bAV/Basisrente (Rürup),
 * Ordergebühr & Handelsplatzentgelt (keine Stempelsteuer), Abgeltungssteuer 26.375%, Sparer-Pauschbetrag.
 */

const packDE = {
  code: 'DE',
  flag: '🇩🇪',
  name: {
    de: 'Deutschland',
    en: 'Germany',
    fr: 'Allemagne',
    it: 'Germania'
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
    de: 'GRV / bAV / Basisrente (Rürup: 30\'826 € / 61\'652 € in 2026), Abgeltungssteuer 26.375 %, Sparer-Pauschbetrag (1\'000 € / 2\'000 €), keine Stempelsteuer.',
    en: 'GRV / bAV / Basisrente (Rürup: €30,826 / €61,652 in 2026), 26.375% withholding tax, €1,000 / €2,000 saver allowance, no stamp duty.',
    fr: 'GRV / bAV / Basisrente (Rürup : 30\'826 € / 61\'652 € en 2026), impôt libératoire 26.375 %, abattement 1\'000 € / 2\'000 €, sans droit de timbre.',
    it: 'GRV / bAV / Basisrente (Rürup: 30\'826 € / 61\'652 € nel 2026), imposta sostitutiva 26.375%, franchigia 1\'000 € / 2\'000 €, nessun bollo.'
  },
  assetClassLabels: {
    pension_cash: { de: 'Gesetzliche Rente / bAV', en: 'Statutory / Occupational Pension (GRV/bAV)', fr: 'Retraite légale / bAV', it: 'Pensione pubblica / bAV' },
    pension_3a_cash: { de: 'Riester / Vorsorgekonto', en: 'Riester / Pension Savings', fr: 'Riester / Compte prévoyance', it: 'Riester / Conto previdenza' },
    pension_3a_fund: { de: 'Altersvorsorgedepot / ETF-Rente', en: 'Retirement ETF Depot', fr: 'Dépôt ETF retraite', it: 'Deposito ETF pensione' },
    pension_3a_managed: { de: 'Basisrente (Rürup) / Fondsrente', en: 'Basisrente (Rürup) Managed', fr: 'Basisrente (Rürup) géré', it: 'Basisrente (Rürup) gestito' },
    pension_fund: { de: 'Betriebliche Fonds-Vorsorge (bAV)', en: 'Occupational Pension Fund (bAV)', fr: 'Fonds de prévoyance bAV', it: 'Fondo pensione aziendale bAV' }
  },
  pension: {
    systemName: { de: 'Deutsches 3-Schichten-System (GRV / bAV / Basisrente)', en: 'German 3-Layer Pension System (GRV / bAV / Rürup)', fr: 'Système allemand à 3 couches (GRV / bAV / Rürup)', it: 'Sistema pensionistico tedesco (GRV / bAV / Rürup)' },
    supportsBuyIn: false,
    employmentOptions: [
      { id: 'single', label: { de: 'Alleinstehend (Einzelveranlagung)', en: 'Single Filing', fr: 'Célibataire', it: 'Singolo' } },
      { id: 'married', label: { de: 'Verheiratet (Zusammenveranlagung)', en: 'Married (Joint Filing)', fr: 'Marié (imposition commune)', it: 'Coniugato' } }
    ],
    buckets: [
      {
        id: 'ruerup',
        name: { de: 'Basisrente (Rürup) inkl. GRV', en: 'Basisrente (Rürup) incl. GRV', fr: 'Basisrente (Rürup)', it: 'Basisrente (Rürup)' },
        assetClasses: ['pension_3a_cash', 'pension_3a_fund', 'pension_3a_managed', 'pension_fund'],
        currency: 'EUR',
        limitsByYear: {
          2025: { single: 29344, married: 58688, employed: 29344, selfEmployedCap: 29344 },
          2026: { single: 30826, married: 61652, employed: 30826, selfEmployedCap: 30826 },
          2027: { single: 32308, married: 64616, employed: 32308, selfEmployedCap: 32308 }
        }
      }
    ]
  },
  tradeCosts: {
    buy: [
      { key: 'courtage', subCategory: 'Ordergebühr', label: { de: 'Ordergebühr / Provision', en: 'Order Commission', fr: 'Frais d\'ordre', it: 'Commissione ordine' }, visible: true },
      { key: 'stampDuty', subCategory: 'Stempelsteuer', label: { de: 'Transaktionssteuer', en: 'Transaction Tax', fr: 'Taxe transaction', it: 'Tassa transazione' }, visible: false },
      { key: 'otherFees', subCategory: 'Handelsplatzentgelt', label: { de: 'Handelsplatz / Fremdspesen (Xetra/TG)', en: 'Venue / Exchange Fee', fr: 'Frais de place', it: 'Spese mercato' }, visible: true }
    ],
    sell: [
      { key: 'courtage', subCategory: 'Ordergebühr', label: { de: 'Ordergebühr / Provision', en: 'Order Commission', fr: 'Frais d\'ordre', it: 'Commissione ordine' }, visible: true },
      {
        key: 'stampDuty',
        subCategory: 'Abgeltungssteuer',
        label: { de: 'Abgeltungssteuer + Soli (auf Gewinn)', en: 'Capital Gains Tax + Soli', fr: 'Impôt plus-values', it: 'Imposta plusvalenze' },
        visible: true,
        presets: [
          { label: '0% (FSA)', rate: 0 },
          { label: '26.375%', rate: 0.26375 },
          { label: '27.82% KiSt', rate: 0.2782 }
        ]
      },
      { key: 'otherFees', subCategory: 'Handelsplatzentgelt', label: { de: 'Handelsplatz / Fremdspesen', en: 'Venue / Exchange Fee', fr: 'Frais de place', it: 'Spese mercato' }, visible: true }
    ],
    dividend: [
      {
        key: 'withholdingTax',
        subCategory: 'Abgeltungssteuer',
        label: { de: 'Abgeltungssteuer + Soli / QSt', en: 'Withholding Tax + Soli', fr: 'Retenue à la source', it: 'Ritenuta alla fonte' },
        visible: true,
        presets: [
          { label: '0% (FSA)', rate: 0 },
          { label: '15% US-QSt', rate: 0.15 },
          { label: '26.375% DE', rate: 0.26375 },
          { label: '27.82% KiSt', rate: 0.2782 }
        ]
      },
      { key: 'otherFees', subCategory: 'Sonstige Gebühren', label: { de: 'Fremdspesen', en: 'Other Fees', fr: 'Autres frais', it: 'Altre spese' }, visible: true }
    ]
  },
  taxRules: {
    capitalGainsTaxRate: 0.26375,
    dividendWithholdingDefault: 0.26375,
    allowanceSingle: 1000,
    allowanceMarried: 2000,
    hasWealthTax: false,
    etfPartialExemptionEquity: 0.30,
    transactionTax: { enabled: false, onBuy: false, onSell: false, domesticRate: 0, foreignRate: 0, name: { de: 'Keine', en: 'None', fr: 'Aucune', it: 'Nessuna' } }
  },
  brokerPresets: [
    { id: 'neobroker_de', label: { de: 'DE Neobroker (0–1 €)', en: 'DE Neobroker (€0–1)', fr: 'Néocourtier DE (0–1 €)', it: 'Neobroker DE (0–1 €)' }, profile: { instituteType: 'broker', tradingAllowed: true, feeCurrency: 'EUR', minFee: 1, feePercent: 0, maxFee: 1, stampDutyCH: false, fxSpreadPercent: 0.2, minOrderVolume: 250 } },
    { id: 'direktbank_de', label: { de: 'DE Direktbank (4.90 € + 0.25 %)', en: 'DE Direct Bank (€4.90 + 0.25%)', fr: 'Banque directe DE', it: 'Banca diretta DE' }, profile: { instituteType: 'bank', tradingAllowed: true, feeCurrency: 'EUR', minFee: 9.9, feePercent: 0.25, maxFee: 69.9, stampDutyCH: false, fxSpreadPercent: 0.4, minOrderVolume: 1500 } },
    { id: 'readonly', label: { de: 'Altersvorsorge (Read-Only)', en: 'Pension (Read-Only)', fr: 'Prévoyance (Lecture seule)', it: 'Previdenza (Sola lettura)' }, profile: { instituteType: 'pension_readonly', tradingAllowed: false, feeCurrency: 'EUR', minFee: 0, feePercent: 0, maxFee: 0, stampDutyCH: false, fxSpreadPercent: 0, minOrderVolume: 0 } }
  ],
  tradingGuard: {
    id: 'de_abgeltung',
    minHoldingDays: 0,
    washSaleDays: 0,
    label: { de: 'DE Abgeltungssteuer- & Sparer-Pauschbetrag-Hinweis', en: 'DE Capital Gains Tax & €1,000 Allowance Guard', fr: 'Garde fiscale DE (26.375 %)', it: 'Guardia fiscale DE (26.375%)' },
    promptInstruction: {
      de: 'Deutscher Steuer-Hinweis AKTIV: Berücksichtige 26.375 % Abgeltungssteuer + Soli auf realisierte Gewinne (30 % Teilfreistellung bei Aktien-ETFs), den Sparer-Pauschbetrag (1\'000 € / 2\'000 €) und getrennte Aktien- vs. Sonstige-Verlusttöpfe.',
      en: 'German Tax Guard ACTIVE: Account for 26.375% capital gains tax (Abgeltungssteuer + Soli, 30% partial exemption on equity ETFs), the €1,000/€2,000 Sparer-Pauschbetrag allowance, and separate stock vs. general loss buckets.'
    }
  },
  reportLabels: {
    pensionMenuKey: 'repPension_DE',
    pensionMenu: { de: 'Altersvorsorge & Rürup', en: 'Retirement & Basisrente', fr: 'Retraite & Basisrente', it: 'Previdenza & Basisrente' },
    pensionTitle: { de: 'Altersvorsorge Performance', en: 'Retirement Performance', fr: 'Performance Retraite', it: 'Performance Previdenza' },
    pensionSub: { de: 'GRV / bAV & Basisrente (Rürup)', en: 'GRV / bAV & Basisrente (Rürup)', fr: 'GRV / bAV & Basisrente', it: 'GRV / bAV & Basisrente' },
    taxMenuKey: 'repTax',
    taxMenu: { de: 'Steuerreport (31.12.)', en: 'Tax Report (Dec 31)', fr: 'Rapport fiscal (31.12)', it: 'Report fiscale (31.12)' },
    taxSub: { de: 'Abgeltungssteuer & Sparer-Pauschbetrag (DE)', en: 'Capital Gains Tax & Saver Allowance (DE)', fr: 'Impôt libératoire & abattement (DE)', it: 'Imposta sostitutiva & franchigia (DE)' },
    chartTitle: { de: 'Historischer Verlauf Altersvorsorge (DE)', en: 'Historical Retirement Growth (DE)', fr: 'Évolution historique Retraite (DE)', it: 'Andamento storico Previdenza (DE)' },
    series1: { de: 'GRV / bAV', en: 'GRV / bAV', fr: 'GRV / bAV', it: 'GRV / bAV' },
    series2: { de: 'Basisrente / Altersvorsorge', en: 'Basisrente / Retirement', fr: 'Basisrente / Retraite', it: 'Basisrente / Previdenza' },
    col1Short: { de: 'bAV', en: 'bAV', fr: 'bAV', it: 'bAV' },
    col2Short: { de: 'Rürup', en: 'Rürup', fr: 'Rürup', it: 'Rürup' },
    macroPension: { de: 'Altersvorsorge & Rürup', en: 'Retirement & Basisrente', fr: 'Retraite & Basisrente', it: 'Previdenza & Basisrente' }
  },
  piiPatterns: [
    { id: 'de_steuerid', label: 'DE Steuer-ID', regex: '\\b\\d{2}\\s?\\d{3}\\s?\\d{3}\\s?\\d{3}\\b' }
  ]
};

module.exports = packDE;
