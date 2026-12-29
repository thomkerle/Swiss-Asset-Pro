/**
 * @file pack_es.js
 * @description Länder-Pack Spanien (ES) für FinBundle Pro RC10 —
 * Seguridad Social, Plan de Pensiones Individual (€1'500) + Plan de Empleo (€8'500),
 * Base del Ahorro (19%–30%), 19% Retención, 0.2% Tasa Tobin, Traspasos & 2-Monate-Regel.
 */

const packES = {
  code: 'ES',
  flag: '🇪🇸',
  name: {
    de: 'Spanien',
    en: 'Spain',
    fr: 'Espagne',
    it: 'Spagna'
  },
  defaultCurrency: 'EUR',
  retirementAge: 65,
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
    de: 'Plan de Pensiones (1\'500 € Individual + 8\'500 € Empleo = 10\'000 €), Base del Ahorro (19–30 %), 19 % Retención, 0.2 % Tasa Tobin, steuerfreie Fondstraspasos & 2-Monate-Anti-Wash-Sale.',
    en: 'Plan de Pensiones (€1,500 individual + €8,500 employer = €10,000), Base del Ahorro (19–30%), 19% withholding, 0.2% Tobin Tax, tax-free fund traspasos & 2-month anti-application rule.',
    fr: 'Plan de Pensiones (1\'500 € individuel + 8\'500 € entreprise), Base del Ahorro (19–30 %), 19 % retenue, Tasa Tobin 0.2 %, traspasos exonérés & règle 2 mois.',
    it: 'Plan de Pensiones (1\'500 € individuale + 8\'500 € aziendale), Base del Ahorro (19–30%), ritenuta 19%, Tasa Tobin 0.2%, traspasos esenti e regola 2 mesi.'
  },
  assetClassLabels: {
    pension_cash: { de: 'Seguridad Social / Plan de Empleo', en: 'Social Security / Employer Pension', fr: 'Seguridad Social / Plan Empleo', it: 'Seguridad Social / Plan Empleo' },
    pension_3a_cash: { de: 'Plan de Previsión Asegurado (PPA)', en: 'Insured Pension Plan (PPA)', fr: 'Plan de Previsión Asegurado (PPA)', it: 'Plan de Previsión Asegurado (PPA)' },
    pension_3a_fund: { de: 'Plan de Pensiones Individual (PPI)', en: 'Individual Pension Plan (PPI)', fr: 'Plan de Pensiones Individuel', it: 'Plan de Pensiones Individuale' },
    pension_3a_managed: { de: 'Plan de Pensiones de Empleo (PPE)', en: 'Employer Pension Plan (PPE)', fr: 'Plan de Pensiones Entreprise (PPE)', it: 'Plan de Pensiones Aziendale (PPE)' },
    pension_fund: { de: 'Fondos de Inversión (Traspasables)', en: 'Spanish Traspasable Mutual Funds', fr: 'Fonds espagnols (Traspasables)', it: 'Fondi comuni (Traspasables)' }
  },
  pension: {
    systemName: { de: 'Spanisches Vorsorgesystem (Plan de Pensiones Individual & Empleo)', en: 'Spanish Retirement System (Individual & Employer Pension Plans)', fr: 'Système espagnol (Plan de Pensiones)', it: 'Sistema spagnolo (Plan de Pensiones)' },
    supportsBuyIn: false,
    employmentOptions: [
      { id: 'employed', label: { de: 'Angestellt (1\'500 € Indiv. + 8\'500 € Empleo)', en: 'Employed (€1,500 Indiv. + €8,500 Employer)', fr: 'Salarié (1\'500 € + 8\'500 €)', it: 'Dipendente (1\'500 € + 8\'500 €)' } },
      { id: 'autonomo', label: { de: 'Autónomo (1\'500 € + 4\'250 € Simplificado)', en: 'Self-Employed / Autónomo (€5,750)', fr: 'Indépendant / Autónomo (5\'750 €)', it: 'Autonomo (5\'750 €)' } }
    ],
    buckets: [
      {
        id: 'plan_individual',
        name: { de: 'Plan de Pensiones Individual (PPI / PPA)', en: 'Individual Pension Plan (PPI / PPA)', fr: 'Plan Individuel (PPI / PPA)', it: 'Piano Individuale (PPI / PPA)' },
        assetClasses: ['pension_3a_cash', 'pension_3a_fund'],
        currency: 'EUR',
        limitsByYear: {
          2025: { employed: 1500, autonomo: 1500, selfEmployedCap: 1500 },
          2026: { employed: 1500, autonomo: 1500, selfEmployedCap: 1500 },
          2027: { employed: 1500, autonomo: 1500, selfEmployedCap: 1500 }
        }
      },
      {
        id: 'plan_empleo',
        name: { de: 'Plan de Empleo / Autónomo Simplificado', en: 'Employer / Autónomo Plan Cap', fr: 'Plan Entreprise / Autónomo', it: 'Piano Aziendale / Autónomo' },
        assetClasses: ['pension_3a_managed', 'pension_fund'],
        currency: 'EUR',
        limitsByYear: {
          2025: { employed: 8500, autonomo: 4250, selfEmployedCap: 4250 },
          2026: { employed: 8500, autonomo: 4250, selfEmployedCap: 4250 },
          2027: { employed: 8500, autonomo: 4250, selfEmployedCap: 4250 }
        }
      }
    ]
  },
  tradeCosts: {
    buy: [
      { key: 'courtage', subCategory: 'Comisión de corretaje', label: { de: 'Order-Kommission (Comisión)', en: 'Brokerage Commission', fr: 'Commission de courtage', it: 'Commissione broker' }, visible: true },
      {
        key: 'stampDuty',
        subCategory: 'Tasa Tobin (ITF 0.2%)',
        label: { de: 'Spanische Tasa Tobin (0.2 % ITF)', en: 'Spanish Tobin Tax (0.2% FTT)', fr: 'Taxe Tobin ES (0.2 %)', it: 'Tasa Tobin ES (0.2%)' },
        visible: true,
        presets: [
          { label: '0%', rate: 0 },
          { label: '0.2% ES (>1B€)', rate: 0.002 }
        ]
      },
      { key: 'otherFees', subCategory: 'Cánones de Bolsa / FX', label: { de: 'Börsengebühr (Cánones) / FX', en: 'Exchange / FX Fees', fr: 'Frais de bourse / FX', it: 'Spese borsa / FX' }, visible: true }
    ],
    sell: [
      { key: 'courtage', subCategory: 'Comisión de corretaje', label: { de: 'Order-Kommission (Comisión)', en: 'Brokerage Commission', fr: 'Commission de courtage', it: 'Commissione broker' }, visible: true },
      { key: 'stampDuty', subCategory: 'IRPF Base del Ahorro', label: { de: 'IRPF Ahorro', en: 'Capital Gains Tax', fr: 'Impôt plus-values', it: 'Imposta plusvalenze' }, visible: false },
      { key: 'otherFees', subCategory: 'Cánones de Bolsa / FX', label: { de: 'Börsengebühr (Cánones) / FX', en: 'Exchange / FX Fees', fr: 'Frais de bourse / FX', it: 'Spese borsa / FX' }, visible: true }
    ],
    dividend: [
      {
        key: 'withholdingTax',
        subCategory: 'Retención IRPF (19%)',
        label: { de: 'Retención (19 %) / Quellensteuer', en: 'Spanish Withholding (19%) / WHT', fr: 'Retenue IRPF (19 %) / Source', it: 'Ritenuta IRPF (19%) / Fonte' },
        visible: true,
        presets: [
          { label: '0%', rate: 0 },
          { label: '15% DBA', rate: 0.15 },
          { label: '19% ES IRPF', rate: 0.19 }
        ]
      },
      { key: 'otherFees', subCategory: 'Sonstige Gebühren', label: { de: 'Bankspesen / FX', en: 'Bank / FX Fees', fr: 'Frais bancaires / FX', it: 'Spese bancarie / FX' }, visible: true }
    ]
  },
  taxRules: {
    capitalGainsTaxRate: 0.21, // Progressive Base del Ahorro: 19% (0-6k), 21% (6-50k), 23% (50-200k), 27% (200-300k), 30% (>300k)
    dividendWithholdingDefault: 0.19,
    allowanceSingle: 0,
    allowanceMarried: 0,
    hasWealthTax: true, // Impuesto sobre el Patrimonio (regional exemptions)
    transactionTax: {
      enabled: true,
      onBuy: true,
      onSell: false,
      domesticRate: 0.002,
      foreignRate: 0,
      name: { de: 'Spanische Tasa Tobin (0.2 %)', en: 'Spanish Tobin Tax (0.2%)', fr: 'Taxe Tobin espagnole (0.2 %)', it: 'Tasa Tobin spagnola (0.2%)' }
    }
  },
  brokerPresets: [
    { id: 'broker_es', label: { de: 'ES Broker (MyInvestor/DEGIRO 2 €)', en: 'ES Low-Cost Broker (€2)', fr: 'Courtier ES (2 €)', it: 'Broker ES (2 €)' }, profile: { instituteType: 'broker', tradingAllowed: true, feeCurrency: 'EUR', minFee: 2, feePercent: 0.12, maxFee: 15, stampDutyCH: false, fxSpreadPercent: 0.25, minOrderVolume: 500 } },
    { id: 'bank_es', label: { de: 'ES Hausbank (BBVA/Santander)', en: 'ES Retail Bank', fr: 'Banque ES', it: 'Banca ES' }, profile: { instituteType: 'bank', tradingAllowed: true, feeCurrency: 'EUR', minFee: 15, feePercent: 0.35, maxFee: 120, stampDutyCH: false, fxSpreadPercent: 0.75, minOrderVolume: 2000 } },
    { id: 'readonly', label: { de: 'Plan de Pensiones (Read-Only)', en: 'Pension Plan (Read-Only)', fr: 'Plan Pension (Lecture seule)', it: 'Piano Pensione (Sola lettura)' }, profile: { instituteType: 'pension_readonly', tradingAllowed: false, feeCurrency: 'EUR', minFee: 0, feePercent: 0, maxFee: 0, stampDutyCH: false, fxSpreadPercent: 0, minOrderVolume: 0 } }
  ],
  tradingGuard: {
    id: 'es_anti_aplicacion_2m',
    minHoldingDays: 0,
    washSaleDays: 60,
    label: { de: 'ES 2-Monate-Regel (Regla Anti-Aplicación) & 19–30 % Ahorro', en: 'ES 2-Month Anti-Application & 19–30% Ahorro Guard', fr: 'Garde ES Règle 2 mois & Base del Ahorro', it: 'Guardia ES Regola 2 mesi & Base del Ahorro' },
    promptInstruction: {
      de: 'Spanischer Steuer-Hinweis AKTIV: Beachte die progressive Base del Ahorro (19 % bis 6\'000 €, 21 % bis 50\'000 €, 23 % bis 200\'000 €, 27 % bis 300\'000 €, 30 % darüber), die 2-Monate-Regel bei Verlustverkäufen (Regla Anti-Aplicación: kein Rückkauf ±2 Monate), 0.2 % Tasa Tobin auf spanische Large-Cap-Aktien sowie steuerfreie Fondstraspasos.',
      en: 'Spanish Tax Guard ACTIVE: Account for progressive Base del Ahorro rates (19%–30%), the 2-month anti-application loss rule (no repurchase within ±2 months), 0.2% Tobin Tax on large Spanish equities, and tax-free mutual fund traspasos.'
    }
  },
  reportLabels: {
    pensionMenuKey: 'repPension_ES',
    pensionMenu: { de: 'Plan de Pensiones (ES)', en: 'Plan de Pensiones (ES)', fr: 'Plan de Pensiones (ES)', it: 'Plan de Pensiones (ES)' },
    pensionTitle: { de: 'Plan de Pensiones Performance', en: 'Plan de Pensiones Performance', fr: 'Performance Plan de Pensiones', it: 'Performance Plan de Pensiones' },
    pensionSub: { de: 'Plan Individual (1\'500 €) & Empleo (8\'500 €)', en: 'Individual (€1,500) & Employer (€8,500) Plans', fr: 'Plan Individuel (1\'500 €) & Empleo (8\'500 €)', it: 'Piano Individuale (1\'500 €) & Empleo (8\'500 €)' },
    taxMenuKey: 'repTax',
    taxMenu: { de: 'Steuerreport (31.12.)', en: 'Tax Report (Dec 31)', fr: 'Rapport fiscal (31.12)', it: 'Report fiscale (31.12)' },
    taxSub: { de: 'IRPF Base del Ahorro (19–30 %) & Modelo 720 (ES)', en: 'IRPF Base del Ahorro (19–30%) & Modelo 720 (ES)', fr: 'IRPF Base del Ahorro (19–30 %) (ES)', it: 'IRPF Base del Ahorro (19–30%) (ES)' },
    chartTitle: { de: 'Historischer Verlauf Plan de Pensiones (ES)', en: 'Historical Development Plan de Pensiones (ES)', fr: 'Évolution historique Plan de Pensiones (ES)', it: 'Andamento storico Plan de Pensiones (ES)' },
    series1: { de: 'Seguridad Social / Empleo', en: 'Social Security / Employer', fr: 'Seguridad Social / Empleo', it: 'Seguridad Social / Empleo' },
    series2: { de: 'Plan Individual / Fondos', en: 'Individual Plan / Funds', fr: 'Plan Individuel / Fonds', it: 'Piano Individuale / Fondi' },
    col1Short: { de: 'PPE', en: 'PPE', fr: 'PPE', it: 'PPE' },
    col2Short: { de: 'PPI', en: 'PPI', fr: 'PPI', it: 'PPI' },
    macroPension: { de: 'Vorsorge (Plan de Pensiones)', en: 'Retirement (Plan de Pensiones)', fr: 'Prévoyance (Plan de Pensiones)', it: 'Previdenza (Plan de Pensiones)' }
  },
  piiPatterns: [
    { id: 'es_dni_nie', label: 'ES DNI/NIE', regex: '\\b(?:[XYZ]\\d{7}|\\d{8})[-\\s]?[A-HJ-NP-TV-Z]\\b' }
  ]
};

module.exports = packES;
