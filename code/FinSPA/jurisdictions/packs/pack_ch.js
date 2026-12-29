/**
 * @file pack_ch.js
 * @description Länder-Pack Schweiz (CH) für FinBundle Pro RC10 — BVG / Säule 3a,
 * CH-Stempelsteuer, 35% Verrechnungssteuer, ESTV 6-Monate-Wächter & AHV PII-Filter.
 */

const packCH = {
  code: 'CH',
  flag: '🇨🇭',
  name: {
    de: 'Schweiz',
    en: 'Switzerland',
    fr: 'Suisse',
    it: 'Svizzera'
  },
  defaultCurrency: 'CHF',
  retirementAge: 65,
  locale: { de: 'de-CH', en: 'en-CH', fr: 'fr-CH', it: 'it-CH' },
  taxYear: {
    type: 'calendar', // 01.01. - 31.12.
    startMonth: 1,
    startDay: 1,
    endMonth: 12,
    endDay: 31,
    label: { de: 'Kalenderjahr (01.01.–31.12.)', en: 'Calendar Year (Jan 1 – Dec 31)', fr: 'Année civile (01.01–31.12)', it: 'Anno solare (01.01–31.12)' }
  },
  summary: {
    de: 'BVG / Säule 3a (2026: CHF 7\'258 / 2027: CHF 7\'373 + Nachzahlung), CH-Stempelsteuer (0.075 % / 0.15 %), 35 % VSt & ESTV 6M-Wächter.',
    en: 'BVG / Pillar 3a (2026: CHF 7,258 / 2027: CHF 7,373 + buy-in), CH Stamp Duty (0.075% / 0.15%), 35% WHT & ESTV 6M guard.',
    fr: 'LPP / Pilier 3a (2026 : CHF 7\'258 / 2027 : CHF 7\'373 + rachat), droit de timbre CH (0.075% / 0.15%), impôt anticipé 35% & garde AFC 6M.',
    it: 'LPP / Pilastro 3a (2026: CHF 7\'258 / 2027: CHF 7\'373 + riscatto), tassa di bollo CH (0.075% / 0.15%), imposta preventiva 35% & guardia AFC 6M.'
  },
  assetClassLabels: {
    pension_cash: { de: 'Pensionskasse (2. Säule / BVG)', en: 'Pension Fund (2nd Pillar / BVG)', fr: 'Caisse de pension (2e pilier / LPP)', it: 'Cassa pensioni (2° pilastro / LPP)' },
    pension_3a_cash: { de: 'Säule 3a Sparkonto', en: 'Pillar 3a Savings Account', fr: 'Compte épargne Pilier 3a', it: 'Conto risparmio Pilastro 3a' },
    pension_3a_fund: { de: 'Säule 3a Wertschriftenfonds', en: 'Pillar 3a Securities Fund', fr: 'Fonds titres Pilier 3a', it: 'Fondo titoli Pilastro 3a' },
    pension_3a_managed: { de: 'Säule 3a Verwaltetes Depot', en: 'Pillar 3a Managed Fund', fr: 'Dépôt géré Pilier 3a', it: 'Deposito gestito Pilastro 3a' },
    pension_fund: { de: 'Freizügigkeit / Vorsorgefonds', en: 'Vested Benefits / Pension Fund', fr: 'Libre passage / Fonds prévoyance', it: 'Libero passaggio / Fondo previdenza' }
  },
  pension: {
    systemName: { de: 'Schweizer 3-Säulen-System (AHV / BVG / 3a)', en: 'Swiss 3-Pillar System (AHV / BVG / 3a)', fr: 'Système suisse des 3 piliers (AVS / LPP / 3a)', it: 'Sistema svizzero dei 3 pilastri (AVS / LPP / 3a)' },
    supportsBuyIn: true,
    buyInStartYear: 2026,
    buyInFirstGapYear: 2025,
    buyInMaxLookbackYears: 10,
    employmentOptions: [
      { id: 'employed', label: { de: 'Angestellt (mit PK / BVG)', en: 'Employed (with Pension Fund)', fr: 'Salarié (avec LPP)', it: 'Dipendente (con LPP)' } },
      { id: 'self_employed_no_pk', label: { de: 'Selbstständig (ohne PK)', en: 'Self-Employed (no PF)', fr: 'Indépendant (sans LPP)', it: 'Indipendente (senza LPP)' } }
    ],
    buckets: [
      {
        id: 'pillar3a',
        name: { de: 'Säule 3a', en: 'Pillar 3a', fr: 'Pilier 3a', it: 'Pilastro 3a' },
        assetClasses: ['pension_3a_cash', 'pension_3a_fund', 'pension_3a_managed', 'pension_fund'],
        currency: 'CHF',
        limitsByYear: {
          2025: { employed: 7258, selfEmployedCap: 36288, selfEmployedRate: 0.20 },
          2026: { employed: 7258, selfEmployedCap: 36288, selfEmployedRate: 0.20 },
          2027: { employed: 7373, selfEmployedCap: 36864, selfEmployedRate: 0.20 }
        }
      }
    ]
  },
  tradeCosts: {
    buy: [
      {
        key: 'courtage',
        subCategory: 'Courtage',
        label: { de: 'Courtage / Kommission', en: 'Brokerage Fee', fr: 'Courtage / Commission', it: 'Commissione broker' },
        visible: true
      },
      {
        key: 'stampDuty',
        subCategory: 'Stempelsteuer',
        label: { de: 'CH-Stempelsteuer', en: 'CH Stamp Duty', fr: 'Droit de timbre CH', it: 'Tassa di bollo CH' },
        visible: true,
        presets: [
          { label: '0%', rate: 0 },
          { label: '0.075% CH', rate: 0.00075 },
          { label: '0.15% Ausl.', rate: 0.0015 }
        ]
      },
      {
        key: 'otherFees',
        subCategory: 'Sonstige Gebühren',
        label: { de: 'Börsengebühr / Sonstige', en: 'Exchange / Other Fees', fr: 'Frais de bourse / Autres', it: 'Spese di borsa / Altre' },
        visible: true
      }
    ],
    sell: [
      {
        key: 'courtage',
        subCategory: 'Courtage',
        label: { de: 'Courtage / Kommission', en: 'Brokerage Fee', fr: 'Courtage / Commission', it: 'Commissione broker' },
        visible: true
      },
      {
        key: 'stampDuty',
        subCategory: 'Stempelsteuer',
        label: { de: 'CH-Stempelsteuer', en: 'CH Stamp Duty', fr: 'Droit de timbre CH', it: 'Tassa di bollo CH' },
        visible: true,
        presets: [
          { label: '0%', rate: 0 },
          { label: '0.075% CH', rate: 0.00075 },
          { label: '0.15% Ausl.', rate: 0.0015 }
        ]
      },
      {
        key: 'otherFees',
        subCategory: 'Sonstige Gebühren',
        label: { de: 'Börsengebühr / Sonstige', en: 'Exchange / Other Fees', fr: 'Frais de bourse / Autres', it: 'Spese di borsa / Altre' },
        visible: true
      }
    ],
    dividend: [
      {
        key: 'withholdingTax',
        subCategory: 'Quellen-/Verrechnungssteuer',
        label: { de: 'Quellensteuer / VSt (DA-1 / CH)', en: 'Withholding Tax (DA-1 / CH VSt)', fr: 'Impôt anticipé / source (DA-1)', it: 'Imposta preventiva / fonte (DA-1)' },
        visible: true,
        presets: [
          { label: '0%', rate: 0 },
          { label: '15% US/DBA', rate: 0.15 },
          { label: '35% CH VSt', rate: 0.35 }
        ]
      },
      {
        key: 'additionalTaxRetention',
        subCategory: 'Zusätzl. Steuerrückbehalt USA',
        label: { de: 'Steuerrückbehalt USA (R-US 164)', en: 'Additional US Tax Retention (CH)', fr: 'Retenue suppl. impôt USA (R-US)', it: 'Trattenuta suppl. USA (R-US 164)' },
        visible: true,
        presets: [
          { label: '0%', rate: 0 },
          { label: '15% USA (CH)', rate: 0.15 }
        ]
      },
      {
        key: 'otherFees',
        subCategory: 'Sonstige Gebühren',
        label: { de: 'Bankspesen', en: 'Bank Fees', fr: 'Frais bancaires', it: 'Spese bancarie' },
        visible: true
      }
    ]
  },
  taxRules: {
    capitalGainsTaxRate: 0, // Private Kapitalgewinne in CH grundsätzlich steuerfrei
    dividendWithholdingDefault: 0.35,
    allowanceSingle: 0,
    allowanceMarried: 0,
    hasWealthTax: true,
    transactionTax: {
      enabled: true,
      onBuy: true,
      onSell: true,
      domesticRate: 0.00075,
      foreignRate: 0.0015,
      name: { de: 'CH-Umsatzabgabe (Stempelsteuer)', en: 'Swiss Stamp Duty', fr: 'Droit de timbre suisse', it: 'Tassa di bollo svizzera' }
    }
  },
  brokerPresets: [
    { id: 'bank_ch', label: { de: 'CH Hausbank (45+)', en: 'CH House Bank (45+)', fr: 'Banque suisse (45+)', it: 'Banca svizzera (45+)' }, profile: { instituteType: 'bank', tradingAllowed: true, feeCurrency: 'CHF', minFee: 45, feePercent: 0.4, maxFee: 250, stampDutyCH: true, fxSpreadPercent: 1.25, minOrderVolume: 4500 } },
    { id: 'broker_ch', label: { de: 'CH / EU Broker (1–10)', en: 'CH / EU Broker (1–10)', fr: 'Courtier CH / UE (1–10)', it: 'Broker CH / UE (1–10)' }, profile: { instituteType: 'broker', tradingAllowed: true, feeCurrency: 'CHF', minFee: 2, feePercent: 0.1, maxFee: 15, stampDutyCH: false, fxSpreadPercent: 0.25, minOrderVolume: 500 } },
    { id: 'readonly', label: { de: 'Vorsorge (Read-Only)', en: 'Pension (Read-Only)', fr: 'Prévoyance (Lecture seule)', it: 'Previdenza (Sola lettura)' }, profile: { instituteType: 'pension_readonly', tradingAllowed: false, feeCurrency: 'CHF', minFee: 0, feePercent: 0, maxFee: 0, stampDutyCH: false, fxSpreadPercent: 0, minOrderVolume: 0 } }
  ],
  tradingGuard: {
    id: 'estv_6m',
    minHoldingDays: 180,
    washSaleDays: 0,
    label: { de: 'CH ESTV 6-Monate-Wächter', en: 'CH ESTV 6-Month Tax Guard', fr: 'Garde fiscale AFC 6 mois', it: 'Guardia fiscale AFC 6 mesi' },
    promptInstruction: {
      de: 'Schweizer ESTV-Steuerwächter AKTIV: Warne ausdrücklich bei Verkäufen mit holdingDays < 180 (Haltedauer unter 6 Monaten -> Risiko gewerbsmässiger Wertschriftenhandel gemäss Kreisschreiben Nr. 36).',
      en: 'Swiss ESTV Tax Guard ACTIVE: Explicitly warn on sales with holdingDays < 180 (holding period under 6 months -> risk of professional securities trader classification under Circular No. 36).'
    }
  },
  reportLabels: {
    pensionMenuKey: 'repPension_CH',
    pensionMenu: { de: 'Säule 3a & PK Performance', en: 'Pillar 3a & PF Performance', fr: 'Performance Pilier 3a & LPP', it: 'Performance Pilastro 3a & LPP' },
    pensionTitle: { de: 'Vorsorge Performance', en: 'Pension Performance', fr: 'Performance de la prévoyance', it: 'Performance previdenziale' },
    pensionSub: { de: 'Säule 3a & PK', en: 'Pillar 3a & Pension Fund', fr: 'Pilier 3a & LPP', it: 'Pilastro 3a & LPP' },
    taxMenuKey: 'repTax',
    taxMenu: { de: 'Steuerreport (31.12.)', en: 'Tax Report (Dec 31)', fr: 'Rapport fiscal (31.12)', it: 'Report fiscale (31.12)' },
    taxSub: { de: 'Steuerrelevante Daten (CH · 31.12.)', en: 'Tax-relevant data (CH · Dec 31)', fr: 'Données fiscales (CH · 31.12)', it: 'Dati fiscali (CH · 31.12)' },
    chartTitle: { de: 'Historischer Verlauf 2. und 3. Säule', en: 'Historical Development Pillar 2 and 3', fr: 'Évolution historique 2e et 3e piliers', it: 'Andamento storico 2° e 3° pilastro' },
    series1: { de: 'Pensionskasse (2. Säule)', en: 'Pension Fund (Pillar 2)', fr: 'Caisse de pension (2e pilier)', it: 'Cassa pensioni (2° pilastro)' },
    series2: { de: 'Säule 3a (Vorsorge)', en: 'Pillar 3a (Provident)', fr: 'Pilier 3a (Prévoyance)', it: 'Pilastro 3a (Previdenza)' },
    col1Short: { de: 'PK', en: 'P2', fr: 'LPP', it: 'CP' },
    col2Short: { de: '3a', en: '3a', fr: '3a', it: '3a' },
    macroPension: { de: 'Vorsorge & Säule 3a', en: 'Pension & Pillar 3a', fr: 'Prévoyance & Pilier 3a', it: 'Previdenza & Pilastro 3a' }
  },
  piiPatterns: [
    { id: 'ch_ahv', label: 'AHV-Nr.', regex: '\\b756\\.\\d{4}\\.\\d{4}\\.\\d{2}\\b' }
  ]
};

module.exports = packCH;
