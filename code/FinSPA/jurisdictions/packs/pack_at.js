/**
 * @file pack_at.js
 * @description Länder-Pack Österreich (AT) für FinBundle Pro RC10 —
 * Pensionskonto / Abfertigung Neu / Prämienbegünstigte Zukunftsvorsorge,
 * 27.5% KESt (Endbesteuerung), keine Stempelsteuer & SVNR PII-Filter.
 */

const packAT = {
  code: 'AT',
  flag: '🇦🇹',
  name: {
    de: 'Österreich',
    en: 'Austria',
    fr: 'Autriche',
    it: 'Austria'
  },
  defaultCurrency: 'EUR',
  retirementAge: 65,
  locale: { de: 'de-AT', en: 'en-GB', fr: 'fr-FR', it: 'it-IT' },
  taxYear: {
    type: 'calendar',
    startMonth: 1,
    startDay: 1,
    endMonth: 12,
    endDay: 31,
    label: { de: 'Kalenderjahr (01.01.–31.12.)', en: 'Calendar Year (Jan 1 – Dec 31)', fr: 'Année civile (01.01–31.12)', it: 'Anno solare (01.01–31.12)' }
  },
  summary: {
    de: 'Pensionskonto / Betriebliche Vorsorge (BVK) & Prämienbegünstigte Zukunftsvorsorge (PZV 2026: 3\'608 €), 27.5 % KESt (25 % Sparzinsen), keine Stempelsteuer, kein Sparer-Freibetrag.',
    en: 'Austrian Pension Account / BVK & Future Provision (PZV 2026: €3,608), 27.5% KESt capital gains/dividend tax (25% bank interest), no stamp duty.',
    fr: 'Compte pension / BVK & Prévoyance avenir (PZV 2026 : 3\'608 €), KESt 27.5 % (25 % intérêts bancaires), sans droit de timbre.',
    it: 'Conto pensione / BVK & Previdenza futura (PZV 2026: 3\'608 €), KESt 27.5% (25% interessi bancari), senza tassa di bollo.'
  },
  assetClassLabels: {
    pension_cash: { de: 'Pensionskonto / Pensionskasse (AT)', en: 'Austrian Pension Account / Fund', fr: 'Compte pension / Caisse (AT)', it: 'Conto pensione / Cassa (AT)' },
    pension_3a_cash: { de: 'Abfertigung Neu (BVK)', en: 'Severance Fund (BVK / Abfertigung Neu)', fr: 'Fonds de prévoyance BVK', it: 'Fondo previdenza BVK' },
    pension_3a_fund: { de: 'Zukunftsvorsorge (PZV / §108g)', en: 'State-Subsidized Pension (PZV)', fr: 'Prévoyance avenir (PZV)', it: 'Previdenza futura (PZV)' },
    pension_3a_managed: { de: 'Fondsgebundene Lebensversicherung (FLV)', en: 'Unit-Linked Life Insurance (FLV)', fr: 'Assurance-vie fonds (FLV)', it: 'Polizza vita unit-linked (FLV)' },
    pension_fund: { de: 'Betriebliche Pensionskasse (bAV AT)', en: 'Occupational Pension Fund (AT)', fr: 'Fonds de pension entreprise (AT)', it: 'Fondo pensione aziendale (AT)' }
  },
  pension: {
    systemName: { de: 'Österreichisches 3-Säulen-System (Pensionskonto / BVK / PZV)', en: 'Austrian 3-Pillar System (Pension / BVK / PZV)', fr: 'Système autrichien à 3 piliers (BVK / PZV)', it: 'Sistema austriaco a 3 pilastri (BVK / PZV)' },
    supportsBuyIn: false,
    employmentOptions: [
      { id: 'employed', label: { de: 'Unselbstständig (PZV + BVK 1.53%)', en: 'Employed (PZV + BVK 1.53%)', fr: 'Salarié (PZV + BVK)', it: 'Dipendente (PZV + BVK)' } },
      { id: 'self_employed', label: { de: 'Selbstständig (SVS + Gewinnfreibetrag)', en: 'Self-Employed (SVS)', fr: 'Indépendant (SVS)', it: 'Autonomo (SVS)' } }
    ],
    buckets: [
      {
        id: 'pzv',
        name: { de: 'Prämienbegünstigte Zukunftsvorsorge (PZV)', en: 'Future Provision (PZV Cap)', fr: 'Prévoyance avenir (PZV)', it: 'Previdenza futura (PZV)' },
        assetClasses: ['pension_3a_cash', 'pension_3a_fund', 'pension_3a_managed', 'pension_fund'],
        currency: 'EUR',
        limitsByYear: {
          2025: { employed: 3504, self_employed: 3504, selfEmployedCap: 3504 },
          2026: { employed: 3608, self_employed: 3608, selfEmployedCap: 3608 },
          2027: { employed: 3716, self_employed: 3716, selfEmployedCap: 3716 }
        }
      }
    ]
  },
  tradeCosts: {
    buy: [
      { key: 'courtage', subCategory: 'Ordergebühr', label: { de: 'Ordergebühr / Spesen', en: 'Order Fee', fr: 'Frais d\'ordre', it: 'Commissione ordine' }, visible: true },
      { key: 'stampDuty', subCategory: 'Transaktionssteuer', label: { de: 'Transaktionssteuer', en: 'Transaction Tax', fr: 'Taxe', it: 'Tassa' }, visible: false },
      { key: 'otherFees', subCategory: 'Börsengebühr / Fremdspesen', label: { de: 'Börse / Handelsplatz / FX', en: 'Exchange / FX Fee', fr: 'Frais de bourse / FX', it: 'Spese mercato / FX' }, visible: true }
    ],
    sell: [
      { key: 'courtage', subCategory: 'Ordergebühr', label: { de: 'Ordergebühr / Spesen', en: 'Order Fee', fr: 'Frais d\'ordre', it: 'Commissione ordine' }, visible: true },
      {
        key: 'stampDuty',
        subCategory: 'KESt (27.5%)',
        label: { de: 'KESt (27.5 % auf Kursgewinn)', en: 'KESt Capital Gains Tax (27.5%)', fr: 'KESt plus-values (27.5 %)', it: 'KESt plusvalenze (27.5%)' },
        visible: true,
        presets: [
          { label: '0%', rate: 0 },
          { label: '27.5% KESt', rate: 0.275 }
        ]
      },
      { key: 'otherFees', subCategory: 'Börsengebühr / Fremdspesen', label: { de: 'Börse / Fremdspesen', en: 'Exchange / Other Fees', fr: 'Frais de bourse', it: 'Spese mercato' }, visible: true }
    ],
    dividend: [
      {
        key: 'withholdingTax',
        subCategory: 'KESt / Quellensteuer',
        label: { de: 'KESt (27.5 %) / Quellensteuer', en: 'KESt (27.5%) / Withholding Tax', fr: 'KESt (27.5 %) / Source', it: 'KESt (27.5%) / Ritenuta' },
        visible: true,
        presets: [
          { label: '0%', rate: 0 },
          { label: '15% DBA', rate: 0.15 },
          { label: '27.5% AT KESt', rate: 0.275 }
        ]
      },
      { key: 'otherFees', subCategory: 'Sonstige Gebühren', label: { de: 'Dividendenspesen / FX', en: 'Dividend / FX Fees', fr: 'Frais bancaires / FX', it: 'Spese bancarie / FX' }, visible: true }
    ]
  },
  taxRules: {
    capitalGainsTaxRate: 0.275,
    bankInterestTaxRate: 0.25,
    dividendWithholdingDefault: 0.275,
    allowanceSingle: 0,
    allowanceMarried: 0,
    hasWealthTax: false,
    transactionTax: { enabled: false, onBuy: false, onSell: false, domesticRate: 0, foreignRate: 0, name: { de: 'Keine', en: 'None', fr: 'Aucune', it: 'Nessuna' } }
  },
  brokerPresets: [
    { id: 'broker_at', label: { de: 'AT Steuereinfach (Flatex/DADAT 5.90 €)', en: 'AT Tax-Simple Broker (€5.90)', fr: 'Courtier AT (5.90 €)', it: 'Broker AT (5.90 €)' }, profile: { instituteType: 'broker', tradingAllowed: true, feeCurrency: 'EUR', minFee: 5.9, feePercent: 0, maxFee: 5.9, stampDutyCH: false, fxSpreadPercent: 0.25, minOrderVolume: 500 } },
    { id: 'bank_at', label: { de: 'AT Hausbank (Erste/Raiffeisen)', en: 'AT Retail Bank', fr: 'Banque AT', it: 'Banca AT' }, profile: { instituteType: 'bank', tradingAllowed: true, feeCurrency: 'EUR', minFee: 19.9, feePercent: 0.35, maxFee: 120, stampDutyCH: false, fxSpreadPercent: 0.6, minOrderVolume: 2000 } },
    { id: 'readonly', label: { de: 'BVK / PZV (Read-Only)', en: 'Pension (Read-Only)', fr: 'Prévoyance (Lecture seule)', it: 'Previdenza (Sola lettura)' }, profile: { instituteType: 'pension_readonly', tradingAllowed: false, feeCurrency: 'EUR', minFee: 0, feePercent: 0, maxFee: 0, stampDutyCH: false, fxSpreadPercent: 0, minOrderVolume: 0 } }
  ],
  tradingGuard: {
    id: 'at_kest',
    minHoldingDays: 0,
    washSaleDays: 0,
    label: { de: 'AT 27.5 % KESt & Meldefonds-Hinweis', en: 'AT 27.5% KESt & Meldefonds Guard', fr: 'Garde fiscale AT (KESt 27.5 %)', it: 'Guardia fiscale AT (KESt 27.5%)' },
    promptInstruction: {
      de: 'Österreichischer Steuer-Hinweis AKTIV: Berücksichtige 27.5 % KESt auf realisierte Kursgewinne & Dividenden (kein Sparer-Freibetrag), Verlustausgleich nur innerhalb desselben Kalenderjahres sowie OeKB-Meldefonds-Status bei ETFs (ausschüttungsgleiche Erträge).',
      en: 'Austrian Tax Guard ACTIVE: Account for 27.5% KESt on realized capital gains and dividends (no annual allowance), same-calendar-year loss offsetting, and OeKB Meldefonds reporting status for ETFs.'
    }
  },
  reportLabels: {
    pensionMenuKey: 'repPension_AT',
    pensionMenu: { de: 'Vorsorge & PZV (AT)', en: 'Austrian Pension & PZV', fr: 'Prévoyance & PZV (AT)', it: 'Previdenza & PZV (AT)' },
    pensionTitle: { de: 'Vorsorge Performance (AT)', en: 'Retirement Performance (AT)', fr: 'Performance Prévoyance (AT)', it: 'Performance Previdenza (AT)' },
    pensionSub: { de: 'Pensionskonto, BVK & Zukunftsvorsorge (AT)', en: 'Pension Account, BVK & PZV (AT)', fr: 'Compte pension, BVK & PZV (AT)', it: 'Conto pensione, BVK & PZV (AT)' },
    taxMenuKey: 'repTax',
    taxMenu: { de: 'Steuerreport (31.12.)', en: 'Tax Report (Dec 31)', fr: 'Rapport fiscal (31.12)', it: 'Report fiscale (31.12)' },
    taxSub: { de: 'KESt (27.5 % / 25 %) & Verlustausgleich (AT)', en: 'KESt (27.5% / 25%) & Loss Offset (AT)', fr: 'KESt (27.5 % / 25 %) (AT)', it: 'KESt (27.5% / 25%) (AT)' },
    chartTitle: { de: 'Historischer Verlauf Vorsorge (AT)', en: 'Historical Retirement Growth (AT)', fr: 'Évolution historique Prévoyance (AT)', it: 'Andamento storico Previdenza (AT)' },
    series1: { de: 'Pensionskonto / PK', en: 'Pension Account', fr: 'Compte pension', it: 'Conto pensione' },
    series2: { de: 'BVK / Zukunftsvorsorge', en: 'BVK / PZV', fr: 'BVK / PZV', it: 'BVK / PZV' },
    col1Short: { de: 'PK', en: 'PK', fr: 'PK', it: 'PK' },
    col2Short: { de: 'PZV', en: 'PZV', fr: 'PZV', it: 'PZV' },
    macroPension: { de: 'Vorsorge (BVK & PZV)', en: 'Retirement (BVK & PZV)', fr: 'Prévoyance (BVK & PZV)', it: 'Previdenza (BVK & PZV)' }
  },
  piiPatterns: [
    { id: 'at_svnr', label: 'AT SVNR', regex: '\\b\\d{4}[\\s-]?\\d{6}\\b' }
  ]
};

module.exports = packAT;
