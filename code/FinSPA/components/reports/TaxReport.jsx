const React = require('react');
const { useEffect, useRef, useMemo, useState } = React;

const getRequire = () => { try { return require; } catch (e) { return () => ({}); } };
const safeRequire = getRequire();

const Icon = safeRequire('../Icons.jsx') || window.Icon || (({name, size = 16}) => <span style={{fontSize: size}}>[{name}]</span>);
const ReportHeader = safeRequire('../ReportHeader.jsx') || window.ReportHeader || (({title, subtitle}) => <div className="mb-8 border-b pb-4"><h2 className="text-3xl font-extrabold">{title}</h2><p>{subtitle}</p></div>);
const DataEngine = safeRequire('../../data/DataEngine.jsx') || window.DataEngine || {};

const { getAssetValueAtDate = () => 0, getAllAssets = () => [], getNormalizedBookings = () => [] } = DataEngine;
const UniversalChart = safeRequire('../../api/UniversalChart.jsx') || window.UniversalChart || (() => <div className="p-4 text-center text-gray-500">UniversalChart fehlt</div>);
const PdfToolkit = safeRequire('../print/PdfToolkit.jsx') || window.PdfToolkit;
const loadJurisMod = (keySuffix, relPath) => {
  try {
    if (typeof window !== 'undefined' && window.__FinSPAModules) {
      const keys = Object.keys(window.__FinSPAModules);
      const found = keys.find(k => k === keySuffix || k.endsWith('/' + keySuffix));
      if (found && typeof window.require === 'function') return window.require(found);
    }
  } catch (e) {}
  return safeRequire(relPath);
};
const JurisdictionRegistry = (typeof window !== 'undefined' && window.FinBundleJurisdictions)
  || loadJurisMod('jurisdictions/JurisdictionRegistry.js', '../../jurisdictions/JurisdictionRegistry.js');
const PensionCalculator = (typeof window !== 'undefined' && window.FinBundlePensionCalculator)
  || loadJurisMod('jurisdictions/PensionCalculator.js', '../../jurisdictions/PensionCalculator.js');

const safeT = (t, key, fallback) => (t && t(key) && t(key) !== key ? t(key) : fallback);

const getLocalTodayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const parseIsoLocal = (isoStr) => {
  if (!isoStr || typeof isoStr !== 'string') return new Date();
  const p = isoStr.split('-').map(Number);
  return (p.length === 3 && !p.some(isNaN)) ? new Date(p[0], p[1] - 1, p[2]) : new Date(isoStr);
};
const getActiveLocale = (data) => {
  const l = (typeof window !== 'undefined' && window.__finbundleLang) || data?.settings?.language || 'de';
  return ({ de: 'de-CH', en: 'en-US', fr: 'fr-CH', it: 'it-CH' }[l] || 'de-CH');
};
const formatIsoDate = (isoStr, locale = 'de-CH') => {
  if (!isoStr || isoStr === '-') return '-';
  const d = parseIsoLocal(isoStr);
  return isNaN(d.getTime()) ? String(isoStr) : d.toLocaleDateString(locale);
};

// Offizielle Schweizer Säule-3a-Höchstabzüge (BSV / ESTV, inkl. Erhöhung per 01.01.2027)
const PILLAR_3A_BSV_TABLE = [
  { fromYear: 2027, small: 7373, large: 36864 },
  { fromYear: 2025, small: 7258, large: 36288 },
  { fromYear: 2023, small: 7056, large: 35280 },
  { fromYear: 2021, small: 6883, large: 34416 },
  { fromYear: 2019, small: 6826, large: 34128 },
  { fromYear: 2017, small: 6768, large: 33840 }
];

const getBsvPillar3aBounds = (year) => {
  const y = Number(year) || new Date().getFullYear();
  for (const entry of PILLAR_3A_BSV_TABLE) {
    if (y >= entry.fromYear) return { small: entry.small, large: entry.large };
  }
  return { small: 6768, large: 33840 };
};

const getEffectivePillar3aLimit = (year, employmentStatus, annualNetIncome, settings = {}) => {
  const y = Number(year) || new Date().getFullYear();
  const bounds = getBsvPillar3aBounds(y);
  const yearOverride = Number(settings?.pillar3aLimits?.[y]);
  if (yearOverride > 0) return { limit: yearOverride, smallCap: bounds.small, largeCap: bounds.large, isCustom: true, incomeCapped: false };

  const customOverride = Number(settings?.pillar3aMaxLimit);
  if (customOverride > 0) return { limit: customOverride, smallCap: bounds.small, largeCap: bounds.large, isCustom: true, incomeCapped: false };

  if (employmentStatus === 'self_employed') {
    const inc = Number(annualNetIncome || 0);
    if (inc > 0) {
      const twentyPct = Math.round(inc * 0.20);
      return {
        limit: Math.min(twentyPct, bounds.large),
        smallCap: bounds.small,
        largeCap: bounds.large,
        isCustom: false,
        incomeCapped: twentyPct < bounds.large
      };
    }
    return { limit: bounds.large, smallCap: bounds.small, largeCap: bounds.large, isCustom: false, incomeCapped: false };
  }
  return { limit: bounds.small, smallCap: bounds.small, largeCap: bounds.large, isCustom: false, incomeCapped: false };
};

const TaxReport = ({ data, activeAssets, dateRange, isTreeVisible, setIsTreeVisible, updateTreeData, fCur, t }) => {
  const reportRef = useRef(null);
  const activeChartEngine = (typeof window !== 'undefined' && window.__activeChartEngine) || data?.settings?.chartEngine || 'echarts';
  const baseCurrency = data?.settings?.baseCurrency || 'CHF';

  const locale = getActiveLocale(data);
  const defaultTaxYear = parseIsoLocal(dateRange?.to || getLocalTodayStr()).getFullYear();
  const [selectedTaxYear, setSelectedTaxYear] = useState(defaultTaxYear);

  useEffect(() => {
      setSelectedTaxYear(defaultTaxYear);
  }, [defaultTaxYear]);

  const allHistoricalAssets = useMemo(() => {
      return getAllAssets ? getAllAssets(data?.banks || []) : (activeAssets || []);
  }, [data?.banks, activeAssets]);

  const availableTaxYears = useMemo(() => {
      const yrs = new Set([defaultTaxYear, defaultTaxYear - 1, new Date().getFullYear(), new Date().getFullYear() + 1]);
      allHistoricalAssets.forEach(a => {
          (a.bookings || []).forEach(b => { if (b.date && b.date.length >= 4) yrs.add(Number(b.date.substring(0, 4))); });
          (a.balances || []).forEach(b => { if (b.date && b.date.length >= 4) yrs.add(Number(b.date.substring(0, 4))); });
      });
      return Array.from(yrs).filter(y => !isNaN(y) && y >= 2000 && y <= 2100).sort((a, b) => b - a);
  }, [allHistoricalAssets, defaultTaxYear]);

  const uiLang = (typeof window !== 'undefined' && window.__finbundleLang) || data?.settings?.language || 'de';
  const activeJurisdiction = useMemo(() => (
    JurisdictionRegistry?.getActiveJurisdiction ? JurisdictionRegistry.getActiveJurisdiction(data?.settings) : null
  ), [data?.settings?.homeCountry]);
  const countryCode = activeJurisdiction?.code || data?.settings?.homeCountry || 'CH';
  const isCH = countryCode === 'CH';
  const isUK = activeJurisdiction?.taxYear?.type === 'uk_april6';

  const taxYear = selectedTaxYear;
  const taxYearLabel = isUK ? `${taxYear}/${String(taxYear + 1).slice(-2)}` : String(taxYear);
  const yearStart = isUK ? `${taxYear}-04-06` : `${taxYear}-01-01`;
  const taxDate = isUK ? `${taxYear + 1}-04-05` : `${taxYear}-12-31`;
  const periodEnd = taxDate;
  const taxDateDisplay = formatIsoDate(taxDate, locale);

  const [activeSectionTab, setActiveSectionTab] = useState('all');
  const [employmentStatus, setEmploymentStatus] = useState(() => data?.settings?.employmentStatus || 'employed');
  const annualNetIncome = data?.settings?.annualNetIncome ?? '';

  useEffect(() => {
    if (data?.settings?.employmentStatus) setEmploymentStatus(data.settings.employmentStatus);
  }, [data?.settings?.employmentStatus]);

  const handleEmploymentStatusChange = (nextStatus) => {
    setEmploymentStatus(nextStatus);
    if (typeof updateTreeData === 'function') {
      updateTreeData({
        settings: {
          ...(data?.settings || {}),
          employmentStatus: nextStatus
        }
      });
    }
  };

  const taxYear3aInfo = useMemo(() => {
    return getEffectivePillar3aLimit(taxYear, employmentStatus, annualNetIncome, data?.settings);
  }, [taxYear, employmentStatus, annualNetIncome, data?.settings]);

  const jurisdictionPension = useMemo(() => {
    if (!PensionCalculator?.computeJurisdictionPensionSummary || !activeJurisdiction) return null;
    return PensionCalculator.computeJurisdictionPensionSummary({
      pack: activeJurisdiction,
      activeAssets: allHistoricalAssets,
      explicitTaxYear: taxYear,
      settings: { ...(data?.settings || {}), employmentStatus, annualNetIncome },
      baseCurrency,
      lang: uiLang
    });
  }, [activeJurisdiction, allHistoricalAssets, taxYear, data?.settings, employmentStatus, annualNetIncome, baseCurrency, uiLang]);

  const max3aLimitTaxYear = isCH ? taxYear3aInfo.limit : (jurisdictionPension?.totalAnnualLimit || jurisdictionPension?.primaryBucket?.limit || 0);
  const max3aWithBuyInTaxYear = (isCH && taxYear >= 2026) ? (max3aLimitTaxYear + taxYear3aInfo.smallCap) : max3aLimitTaxYear;

  const normBookings = useMemo(() => {
      return getNormalizedBookings ? getNormalizedBookings(allHistoricalAssets) : [];
  }, [allHistoricalAssets]);

  const { yearDividends, yearInterests, yearRents, taxableIncomesTotal, estimatedVStRefund } = useMemo(() => {
      let divTot = 0;
      let intTot = 0;
      let rentTot = 0;

      normBookings.filter(bk => {
          if (!bk.date) return false;
          if (bk.date < yearStart || bk.date > periodEnd) return false;
          if (String(bk.type || '').toLowerCase() === 'split') return false;
          
          const isPassiveCat = ['Dividenden', 'Zinsen', 'Mieteinnahmen'].includes(bk.category);
          return bk.type === 'income' && isPassiveCat;
      }).forEach(bk => {
          const val = Number(bk._baseValue || 0);
          if (bk.category === 'Dividenden') divTot += val;
          else if (bk.category === 'Zinsen') intTot += val;
          else if (bk.category === 'Mieteinnahmen') rentTot += val;
      });

      const total = divTot + intTot + rentTot;
      const vStEst = (divTot + intTot) * 0.35;

      return {
          yearDividends: divTot,
          yearInterests: intTot,
          yearRents: rentTot,
          taxableIncomesTotal: total,
          estimatedVStRefund: vStEst
      };
  }, [normBookings, yearStart, periodEnd]);

  const pillar3aDeduction = useMemo(() => {
      if (jurisdictionPension) {
          return isCH
            ? (jurisdictionPension.primaryBucket?.paid ?? 0)
            : (jurisdictionPension.totalAnnualPaid ?? jurisdictionPension.primaryBucket?.paid ?? 0);
      }
      let ytd3aDeposits = 0;
      const is3aClass = (ac) => ['pension_3a_cash', 'pension_3a_fund', 'pension_3a_managed'].includes((ac || '').toLowerCase());

      const pillar3Assets = allHistoricalAssets.filter(a => {
          const ac = (a.assetClass || '').toLowerCase();
          const name = (a.name || '').toLowerCase();
          if (ac === 'pension_cash' || name.includes('3b') || name.includes('pensionskasse')) return false;
          return is3aClass(ac) || name.includes('3a') || name.includes('rendita') || (name.includes('vorsorge') && !name.includes('pk'));
      });

      pillar3Assets.forEach(asset => {
          (asset.bookings || []).forEach(bk => {
              if (bk._isAutoValuation || !bk.date || bk.date < yearStart || bk.date > periodEnd) return;

              const bType = String(bk.type || '').toLowerCase();
              const sub = String(bk.subCategory || bk.category || '').toLowerCase();
              const comment = String(bk.comment || '').toLowerCase();

              const isInternalShift = 
                  sub.includes('zins') || 
                  sub.includes('dividende') || 
                  sub.includes('umbuchung') || 
                  sub.includes('übertrag') || 
                  sub.includes('transfer');

              if (isInternalShift) return;

              const isRegularDeposit = (bType === 'einzahlung');
              const isDirectFundDeposit = (bType === 'kauf') && (
                  sub.includes('direkteinzahlung') || 
                  sub.includes('neugeld') || 
                  sub.includes('einzahlung') ||
                  sub.includes('nachzahlung') ||
                  sub.includes('einkauf') ||
                  comment.includes('#neugeld') ||
                  comment.includes('#nachzahlung')
              );

              if (isRegularDeposit || isDirectFundDeposit) {
                  const amt = Number(bk.amount || 0);
                  const rate = parseFloat(String(bk.bookingExchangeRate || asset.exchangeRate || 1).replace(',', '.'));
                  ytd3aDeposits += amt * rate;
              }
          });
      });

      return ytd3aDeposits;
  }, [jurisdictionPension, isCH, allHistoricalAssets, yearStart, periodEnd]);

  const { 
      accountsAssets, securitiesAssets, realEstateAssets, debtAssets, taxFreeAssets,
      accountsTotal, securitiesTotal, realEstateTotal, debtsTotal, taxFreeTotal,
      grossTaxableWealth, netTaxableWealth
  } = useMemo(() => {
      let accTot = 0, secTot = 0, reTot = 0, debtTot = 0, tfTot = 0;
      const accList = [], secList = [], reList = [], debtList = [], tfList = [];

      allHistoricalAssets.forEach(a => {
          const val = getAssetValueAtDate(a, taxDate, allHistoricalAssets, baseCurrency);
          if (Math.abs(val) < 0.005) return;

          const ac = (a.assetClass || '').toLowerCase();
          const item = { 
              name: a.name, 
              val: Math.abs(val), 
              class: a.assetClass, 
              currency: a.currency || baseCurrency,
              ticker: a.ticker || a.isin || '-'
          };

          if (['pension_cash', 'pension_fund', 'pension_3a_cash', 'pension_3a_fund', 'pension_3a_managed'].includes(ac)) {
              tfTot += val;
              tfList.push(item);
          } else if (ac === 'mortgage' || val < 0) {
              const debtVal = Math.abs(val);
              debtTot += debtVal;
              debtList.push({ ...item, val: debtVal });
          } else if (ac === 'cash' || ac === 'credit_card') {
              accTot += val;
              accList.push(item);
          } else if (['stock', 'fund', 'crypto', 'managed_fund'].includes(ac)) {
              secTot += val;
              secList.push(item);
          } else if (ac === 'realestate') {
              reTot += val;
              reList.push(item);
          } else {
              accTot += val;
              accList.push(item);
          }
      });

      const grossTaxable = accTot + secTot + reTot;
      const netTaxable = Math.max(0, grossTaxable - debtTot);

      return {
          accountsAssets: accList.sort((a,b) => b.val - a.val),
          securitiesAssets: secList.sort((a,b) => b.val - a.val),
          realEstateAssets: reList.sort((a,b) => b.val - a.val),
          debtAssets: debtList.sort((a,b) => b.val - a.val),
          taxFreeAssets: tfList.sort((a,b) => b.val - a.val),
          accountsTotal: accTot,
          securitiesTotal: secTot,
          realEstateTotal: reTot,
          debtsTotal: debtTot,
          taxFreeTotal: tfTot,
          grossTaxableWealth: grossTaxable,
          netTaxableWealth: netTaxable
      };
  }, [allHistoricalAssets, taxDate, baseCurrency]);

  const jurisdictionTaxInsights = useMemo(() => {
      if (!PensionCalculator?.computeJurisdictionTaxInsights || !activeJurisdiction) return null;
      return PensionCalculator.computeJurisdictionTaxInsights({
          pack: activeJurisdiction,
          yearDividends,
          yearInterests,
          yearRents,
          securitiesTotal,
          effectiveStatus: jurisdictionPension?.effectiveStatus || employmentStatus,
          lang: uiLang
      });
  }, [activeJurisdiction, yearDividends, yearInterests, yearRents, securitiesTotal, jurisdictionPension?.effectiveStatus, employmentStatus, uiLang]);

  const titleText = safeT(t, 'titleTaxReportYear', `Steuer-Report (Steuerjahr ${taxYearLabel})`).replace('{year}', taxYearLabel);
  const subText = isUK
    ? `${activeJurisdiction?.flag || ''} UK Tax Year ${taxYearLabel} (${formatIsoDate(yearStart, locale)} – ${taxDateDisplay})`
    : safeT(t, 'subTaxReportYear', `Vermögenswerte & Erträge für die Steuererklärung per 31.12.${taxYear}`).replace('{year}', taxYear);

  useEffect(() => {
    const buildReportData = async () => {
        const kpis = [
            { label: safeT(t, 'labelTaxableWealth', 'Steuerbares Reinvermögen'), value: fCur(netTaxableWealth), sub: safeT(t, 'descTaxDateAfterDebts', `Stichtag: 31.12.${taxYear} (nach Schulden)`).replace('{year}', taxYear), color: '#2563eb' },
            { label: safeT(t, 'labelTaxableIncomesYear', `Steuerbare Erträge (${taxYear})`).replace('{year}', taxYear), value: fCur(taxableIncomesTotal), sub: safeT(t, 'descTaxIncomeBreakdown', `Div: ${fCur(yearDividends)} | Zins: ${fCur(yearInterests)}`).replace('{div}', fCur(yearDividends)).replace('{int}', fCur(yearInterests)), color: '#10b981' },
            { label: safeT(t, 'labelTaxDeduction', 'Vorsorgeabzug (3A)'), value: fCur(pillar3aDeduction), sub: `Max ${taxYear}: ${fCur(max3aLimitTaxYear)} (${employmentStatus === 'self_employed' ? safeT(t, 'labelSelfEmployedShort', 'Selbstständig') : safeT(t, 'labelEmployedShort', 'Angestellt')})`, color: '#f59e0b' },
            { label: safeT(t, 'labelTaxFreePensionCapital', 'Vorsorgekapital (Steuerfrei)'), value: fCur(taxFreeTotal), sub: safeT(t, 'descPensionSavingsPhase', 'Säule 2 & Säule 3a (in Ansparphase)'), color: '#8b5cf6' }
        ];

        let chartsData = [];
        if (PdfToolkit && typeof PdfToolkit.captureCharts === 'function') {
             chartsData = await PdfToolkit.captureCharts(reportRef.current, document.documentElement.classList.contains('dark'));
        }

        const tableHeaders = [
            safeT(t, 'colTaxCategory', 'Steuer-Kategorie'),
            safeT(t, 'colAssetPosition', 'Bezeichnung / Asset'),
            safeT(t, 'colIdentificationCurrency', 'Identifikation / Währung'),
            safeT(t, 'colTaxValueDec31', 'Steuerwert (31.12.)')
        ];
        
        const tableBody = [];

        if (accountsAssets.length > 0) {
            tableBody.push([{ text: safeT(t, 'sectionTaxAccounts', 'A. BANKGUTHABEN & KONTEN'), bold: true }, '', '', { text: fCur(accountsTotal), bold: true }]);
            accountsAssets.forEach(a => tableBody.push([`   ${safeT(t, 'labelBankAccountSavings', 'Guthaben / Sparkonto')}`, a.name, a.currency, fCur(a.val)]));
        }

        if (securitiesAssets.length > 0) {
            tableBody.push([{ text: safeT(t, 'sectionTaxSecurities', 'B. WERTSCHRIFTEN & KRYPTO (STEUERWERT)'), bold: true }, '', '', { text: fCur(securitiesTotal), bold: true }]);
            securitiesAssets.forEach(a => tableBody.push([`   ${safeT(t, 'labelSecurityShare', 'Wertpapier / Anteil')}`, a.name, a.ticker, fCur(a.val)]));
        }

        if (realEstateAssets.length > 0) {
            tableBody.push([{ text: safeT(t, 'sectionTaxRealEstate', 'C. LIEGENSCHAFTEN (STEUERWERT)'), bold: true }, '', '', { text: fCur(realEstateTotal), bold: true }]);
            realEstateAssets.forEach(a => tableBody.push([`   ${safeT(t, 'labelPropertyOwnership', 'Immobilie / Eigentum')}`, a.name, a.currency, fCur(a.val)]));
        }

        if (debtAssets.length > 0) {
            tableBody.push([{ text: safeT(t, 'sectionTaxDebts', 'D. SCHULDEN & HYPOTHEKEN (STEUERABZUG)'), bold: true }, '', '', { text: `-${fCur(debtsTotal)}`, bold: true, color: '#ef4444' }]);
            debtAssets.forEach(a => tableBody.push([`   ${safeT(t, 'labelMortgageDebt', 'Hypothekarschuld')}`, a.name, a.currency, `-${fCur(a.val)}`]));
        }

        tableBody.push([
            { text: safeT(t, 'sectionTaxTotalNetWealth', 'TOTAL STEUERBARES REINVERMÖGEN'), bold: true }, 
            '', 
            '', 
            { text: fCur(netTaxableWealth), bold: true, color: '#2563eb' }
        ]);

        if (taxFreeAssets.length > 0) {
            tableBody.push(['', '', '', '']);
            tableBody.push([{ text: safeT(t, 'sectionTaxPensionFree', 'E. VORSORGEKAPITAL (STEUERFREI)'), bold: true }, '', '', { text: fCur(taxFreeTotal), bold: true, color: '#8b5cf6' }]);
            taxFreeAssets.forEach(a => tableBody.push([`   ${safeT(t, 'labelPillar3aOrPk', 'Säule 3a / PK')}`, a.name, a.currency, fCur(a.val)]));
        }

        return { chartsData, tableHeaders, tableBody, kpis };
    };

    const handlePdfExport = async () => {
      try {
        if (!PdfToolkit) return;
        const { chartsData, tableHeaders, tableBody, kpis } = await buildReportData();

        await PdfToolkit.exportReport({
          title: titleText,
          subtitle: `${subText} | ${safeT(t, 'labelTaxDate', 'Stichtag für Steuererklärung:')} 31.12.${taxYear}`,
          tableHeaders, 
          tableBody, 
          colWidthsPct: [0.28, 0.36, 0.18, 0.18],
          colAligns: ['left', 'left', 'center', 'right'],
          kpis,
          chartsData, 
          data
        });
      } catch (err) {
        console.error("[FinBundle Pro] PDF Export Error im TaxReport:", err);
      }
    };

    const handleBatchExport = (e) => {
        const exportPromise = new Promise(async (resolve) => {
            try {
                const { chartsData, tableHeaders, tableBody, kpis } = await buildReportData();
                resolve({
                    order: 13, 
                    title: titleText,
                    subtitle: `${subText} | 31.12.${taxYear}`,
                    tableHeaders,
                    tableBody,
                    colWidthsPct: [0.28, 0.36, 0.18, 0.18],
                    colAligns: ['left', 'left', 'center', 'right'],
                    kpis,
                    chartsData
                });
            } catch (err) {
                console.error("[FinBundle Pro] Batch Export Error im TaxReport:", err);
                resolve(null);
            }
        });

        if (e.detail && typeof e.detail.registerPromise === 'function') {
            e.detail.registerPromise(exportPromise);
        }
    };

    window.addEventListener('triggerPdfExport', handlePdfExport);
    window.addEventListener('triggerPdfBatchExport', handleBatchExport);
    
    return () => {
        window.removeEventListener('triggerPdfExport', handlePdfExport);
        window.removeEventListener('triggerPdfBatchExport', handleBatchExport);
    };
  }, [accountsAssets, securitiesAssets, realEstateAssets, debtAssets, taxFreeAssets, accountsTotal, securitiesTotal, realEstateTotal, debtsTotal, taxFreeTotal, netTaxableWealth, taxableIncomesTotal, yearDividends, yearInterests, pillar3aDeduction, estimatedVStRefund, taxYear, fCur, data, titleText, subText, t]);

  return (
    <div className="max-w-7xl px-2.5 sm:px-4 md:px-8 pb-10 sm:pb-12" ref={reportRef}>

      {/* Steuerjahr- & Erwerbsstatus-Auswahl (2027-fähig) */}
      <div className="print-hide flex flex-wrap items-center justify-between gap-3 mb-4 px-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-gray-500 dark:text-gray-400 flex items-center gap-1.5">
            <Icon name="Calendar" size={14} className="text-blue-500" />
            <span className="px-1.5 py-0.5 rounded bg-gray-100 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 font-mono text-[10px] text-slate-700 dark:text-slate-200">
              {activeJurisdiction?.flag || ''} {countryCode}
            </span>
            <span>{safeT(t, 'labelSelectTaxYear', 'Steuerjahr')}:</span>
          </span>
          <div className="inline-flex flex-wrap items-center bg-gray-100 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl p-1 gap-1 text-xs font-bold">
            {availableTaxYears.slice(0, 6).map(yr => (
              <button
                key={yr}
                type="button"
                onClick={() => setSelectedTaxYear(yr)}
                className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                  taxYear === yr
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-gray-600 dark:text-gray-300 hover:bg-white dark:hover:bg-slate-700'
                }`}
              >
                {isUK ? `${yr}/${String(yr + 1).slice(-2)}` : yr}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="font-bold text-gray-500 dark:text-gray-400 hidden sm:inline">
            {isCH ? safeT(t, 'label3aStatusPrefix', '3a-Status') : 'Status'}:
          </span>
          {isCH ? (
            <div className="inline-flex bg-gray-100 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl p-1 gap-1 font-bold">
              <button
                type="button"
                onClick={() => handleEmploymentStatusChange('employed')}
                className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${employmentStatus === 'employed' ? 'bg-blue-600 text-white shadow-xs' : 'text-gray-600 dark:text-gray-300 hover:bg-white dark:hover:bg-slate-700'}`}
              >
                {safeT(t, 'labelEmployedShort', 'Angestellt (mit PK)')}
              </button>
              <button
                type="button"
                onClick={() => handleEmploymentStatusChange('self_employed')}
                className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${employmentStatus === 'self_employed' ? 'bg-emerald-600 text-white shadow-xs' : 'text-gray-600 dark:text-gray-300 hover:bg-white dark:hover:bg-slate-700'}`}
              >
                {safeT(t, 'labelSelfEmployedShort', 'Selbstständig (ohne PK)')}
              </button>
            </div>
          ) : (
            <div className="inline-flex flex-wrap bg-gray-100 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl p-1 gap-1 font-bold">
              {(jurisdictionPension?.employmentOptions || []).map((opt, oi) => {
                const active = jurisdictionPension?.effectiveStatus === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleEmploymentStatusChange(opt.id)}
                    className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${active ? (oi === 0 ? 'bg-blue-600 text-white shadow-xs' : 'bg-emerald-600 text-white shadow-xs') : 'text-gray-600 dark:text-gray-300 hover:bg-white dark:hover:bg-slate-700'}`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* KPI Dashboard Grid */}
      <div className="grid grid-cols-2 md:grid-cols-2 xl:grid-cols-4 gap-2.5 sm:gap-5 mb-5 sm:mb-8 p-1">
         
         <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 p-3.5 sm:p-6 rounded-2xl shadow-sm border-b-4 border-b-blue-500 overflow-hidden">
            <div className="text-gray-500 text-xs font-bold uppercase tracking-wider mb-2 flex items-center gap-2">
                <Icon name="Building" size={14} className="text-blue-500" />
                {safeT(t, 'labelTaxableWealth', 'STEUERBARES REINVERMÖGEN')}
            </div>
            <div className="font-black text-lg sm:text-2xl text-slate-900 dark:text-white truncate">
                {fCur(netTaxableWealth)}
            </div>
            <div className="text-xs text-gray-400 mt-2 truncate">
                {safeT(t, 'statusAsOf', 'Stichtag:')} {isUK ? taxDateDisplay : `31.12.${taxYear}`} ({safeT(t, 'descTaxEstateDebts', 'nach Schulden')})
            </div>
         </div>

         <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 p-3.5 sm:p-6 rounded-2xl shadow-sm border-b-4 border-b-emerald-500 overflow-hidden">
            <div className="text-gray-500 text-xs font-bold uppercase tracking-wider mb-2 flex items-center gap-2">
                <Icon name="TrendingUp" size={14} className="text-emerald-500" />
                {safeT(t, 'labelTaxableIncomesYear', `STEUERBARE ERTRÄGE (${taxYearLabel})`).replace('{year}', taxYearLabel)}
            </div>
            <div className="font-black text-lg sm:text-2xl text-emerald-600 dark:text-emerald-400 truncate">
                {fCur(taxableIncomesTotal)}
            </div>
            <div className="text-xs text-gray-400 mt-2 truncate">
                {safeT(t, 'descTaxIncomeBreakdown', `Div: ${fCur(yearDividends)} | Zins: ${fCur(yearInterests)}`).replace('{div}', fCur(yearDividends)).replace('{int}', fCur(yearInterests))}
            </div>
         </div>

         <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 p-3.5 sm:p-6 rounded-2xl shadow-sm border-b-4 border-b-amber-500 overflow-hidden">
            <div className="text-gray-500 text-xs font-bold uppercase tracking-wider mb-2 flex items-center justify-between gap-1">
                <span className="flex items-center gap-1.5 truncate">
                    <Icon name="Target" size={14} className="text-amber-500 shrink-0" />
                    <span className="truncate">{isCH ? safeT(t, 'labelTaxDeduction', 'VORSORGEABZUG (3A)') : (jurisdictionPension?.primaryBucket?.name || safeT(t, 'labelTaxDeduction', 'VORSORGEABZUG'))}</span>
                </span>
                <span className="text-[10px] font-mono font-bold bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 px-1.5 py-0.5 rounded shrink-0">
                    Max {fCur(max3aLimitTaxYear)}
                </span>
            </div>
            <div className="font-black text-lg sm:text-2xl text-amber-600 dark:text-amber-400 truncate">
                {fCur(pillar3aDeduction || 0)}
            </div>
            <div className="text-[11px] text-gray-400 mt-1.5 truncate">
                {isCH
                  ? (pillar3aDeduction > max3aLimitTaxYear && taxYear >= 2026
                      ? `${safeT(t, 'labelInclBuyInHint', 'Inkl. Nachzahlung')} (Max. ${fCur(max3aWithBuyInTaxYear)})`
                      : safeT(t, 'descVstRefundEstimate', `VSt-Rückforderung (35%): ~${fCur(estimatedVStRefund)}`).replace('{val}', fCur(estimatedVStRefund)))
                  : `${activeJurisdiction?.flag || ''} ${countryCode} • ${formatIsoDate(yearStart, locale)} – ${taxDateDisplay}`}
            </div>
         </div>

         <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 p-3.5 sm:p-6 rounded-2xl shadow-sm border-b-4 border-b-purple-500 overflow-hidden">
            <div className="text-gray-500 text-xs font-bold uppercase tracking-wider mb-2 flex items-center gap-2">
                <Icon name="Shield" size={14} className="text-purple-500" />
                {safeT(t, 'labelTaxFreePensionCapital', 'VORSORGEKAPITAL (STEUERFREI)')}
            </div>
            <div className="font-black text-lg sm:text-2xl text-purple-600 dark:text-purple-400 truncate">
                {fCur(taxFreeTotal)}
            </div>
            <div className="text-xs text-gray-400 mt-2 truncate">
                {isCH ? safeT(t, 'descPensionSavingsPhase', 'Säule 2 & Säule 3a (in Ansparphase)') : (jurisdictionPension?.systemName || safeT(t, 'descPensionSavingsPhase', 'Vorsorgekapital'))}
            </div>
         </div>
      </div>

      {/* Länderspezifische Steuer-Kennzahlen (DE Sparer-Pauschbetrag / Abgeltungssteuer, UK Dividend/CGT Allowance, IT Bollo & 26%, FR 30% PFU, US 1099-DIV/LTCG) */}
      {!isCH && jurisdictionTaxInsights && (jurisdictionTaxInsights.items.length > 0 || jurisdictionTaxInsights.note) && (
        <div className="bg-blue-50/60 dark:bg-slate-900 border border-blue-200/80 dark:border-blue-900/60 rounded-2xl p-4 sm:p-5 mb-6 shadow-xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white flex items-center gap-2">
              <Icon name="Shield" size={15} className="text-blue-600 dark:text-blue-400" />
              <span>{activeJurisdiction?.flag || ''} {jurisdictionPension?.countryName || countryCode} — {safeT(t, 'labelSelectTaxYear', 'Steuerjahr')} {taxYearLabel}</span>
            </h4>
            <span className="text-[11px] font-mono text-gray-500 dark:text-gray-400">
              {formatIsoDate(yearStart, locale)} – {taxDateDisplay}
            </span>
          </div>
          {jurisdictionTaxInsights.items.length > 0 && (
            <div className={`grid grid-cols-1 ${jurisdictionTaxInsights.items.length >= 2 ? 'md:grid-cols-2' : ''} gap-3`}>
              {jurisdictionTaxInsights.items.map((item, idx) => (
                <div key={idx} className="bg-white dark:bg-slate-950/70 border border-blue-100 dark:border-slate-800 rounded-xl p-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">{item.label}</div>
                    <div className="text-[11px] text-gray-500 dark:text-gray-400 truncate">{item.sub}</div>
                  </div>
                  <div className="font-mono font-black text-sm text-blue-700 dark:text-blue-300 shrink-0">
                    {fCur(item.amount, baseCurrency)}
                  </div>
                </div>
              ))}
            </div>
          )}
          {jurisdictionTaxInsights.note && (
            <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
              {jurisdictionTaxInsights.note}
            </p>
          )}
        </div>
      )}

      {/* Diagramme */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 sm:gap-8 mb-6 sm:mb-8">
            <div 
               className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl p-3.5 sm:p-6 shadow-sm chart-export-block"
               data-pdf-title={safeT(t, 'titleTaxStructurePdf', 'Steuerliche Vermögensstruktur')}
            >
                <h3 className="font-bold text-lg mb-6 flex items-center gap-2 text-slate-800 dark:text-slate-200">
                    <Icon name="PieChart" className="text-blue-500" /> {safeT(t, 'titleTaxStructureYear', `Steuerliche Struktur (Stichtag 31.12.${taxYear})`).replace('{year}', taxYear)}
                </h3>
                <div style={{ width: '100%', height: '300px' }}>
                    <UniversalChart 
                        engine={activeChartEngine}
                        type="doughnut"
                        labels={[safeT(t, 'labelBankAccounts', 'Bankkonten'), safeT(t, 'labelSecuritiesCrypto', 'Wertschriften / Krypto'), safeT(t, 'labelRealEstateTax', 'Liegenschaften'), safeT(t, 'labelPensionTaxFree', 'Vorsorge (Steuerfrei)')]}
                        datasets={[{
                            data: [accountsTotal, securitiesTotal, realEstateTotal, taxFreeTotal],
                            backgroundColor: ['#3b82f6', '#10b981', '#f59e0b', '#8b5cf6'],
                            valueFormatter: fCur
                        }]} 
                        height="100%"
                        options={{
                            legend: { type: 'scroll', bottom: 0, itemGap: 12, itemWidth: 10, itemHeight: 10, textStyle: { fontSize: 11 } },
                            series: [{ center: ['50%', '43%'], radius: ['38%', '66%'] }]
                        }}
                    />
                </div>
            </div>

            <div 
               className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl p-3.5 sm:p-6 shadow-sm chart-export-block"
               data-pdf-title={safeT(t, 'titleTaxInflowsPdf', 'Zusammensetzung Steuerbare Erträge')}
            >
                <h3 className="font-bold text-lg mb-6 flex items-center gap-2 text-slate-800 dark:text-slate-200">
                    <Icon name="BarChart2" className="text-emerald-500" /> {safeT(t, 'titleTaxInflowsYear', `Zuflüsse Steuerjahr ${taxYear} (Wertschriftenertrag)`).replace('{year}', taxYear)}
                </h3>
                <div style={{ width: '100%', height: '300px' }}>
                    <UniversalChart 
                        engine={activeChartEngine}
                        type="bar"
                        labels={[safeT(t, 'labelDividends', 'Dividenden'), safeT(t, 'labelInterests', 'Zinsen'), ...(yearRents > 0 ? [safeT(t, 'labelRents', 'Mieten')] : []), safeT(t, 'labelTotalTaxInflows', 'Total Erträge')]}
                        datasets={[{
                            label: safeT(t, 'labelYield', 'Ertrag') + ' in ' + baseCurrency,
                            data: [yearDividends, yearInterests, ...(yearRents > 0 ? [yearRents] : []), taxableIncomesTotal],
                            backgroundColor: ['#10b981', '#3b82f6', ...(yearRents > 0 ? ['#f59e0b'] : []), '#8b5cf6'],
                            valueFormatter: fCur
                        }]} 
                        height="100%"
                        options={{
                            grid: { top: 28, bottom: 68, left: '3%', right: '3%', containLabel: true },
                            legend: { type: 'scroll', bottom: 0, itemGap: 14, itemWidth: 10, itemHeight: 10, textStyle: { fontSize: 11 } },
                            xAxis: { axisLabel: { interval: 'auto', hideOverlap: true, rotate: 0, margin: 10, fontSize: 10.5 } },
                            yAxis: { axisLabel: { fontSize: 10.5 } }
                        }}
                    />
                </div>
            </div>
      </div>

      {/* Wertschriften- und Vermögensverzeichnis */}
      <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
          <div className="p-5 border-b border-gray-100 dark:border-slate-800 bg-gray-50/50 dark:bg-slate-800/30 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <h3 className="font-bold text-lg text-slate-800 dark:text-slate-200 flex items-center gap-2">
                  <Icon name="List" className="text-slate-500" /> {isUK ? `Securities & Accounts Valuation as of ${taxDateDisplay} (UK Tax Year ${taxYearLabel})` : safeT(t, 'titleTaxListingDec31', `Wertschriften- und Guthabenverzeichnis per 31.12.${taxYear}`).replace('{year}', taxYear)}
              </h3>
              <div className="flex gap-1.5 bg-gray-200/60 dark:bg-slate-800 p-1 rounded-lg text-xs font-semibold print-hide">
                  <button onClick={() => setActiveSectionTab('all')} className={`px-3 py-1.5 rounded-md transition-all ${activeSectionTab === 'all' ? 'bg-white dark:bg-slate-700 shadow-sm text-slate-900 dark:text-white font-bold' : 'text-gray-500'}`}>{safeT(t, 'tabAll', 'Alle')}</button>
                  <button onClick={() => setActiveSectionTab('taxable')} className={`px-3 py-1.5 rounded-md transition-all ${activeSectionTab === 'taxable' ? 'bg-white dark:bg-slate-700 shadow-sm text-blue-600 dark:text-blue-400 font-bold' : 'text-gray-500'}`}>{safeT(t, 'labelTaxableWealth', 'Steuerbar')}</button>
                  <button onClick={() => setActiveSectionTab('pension')} className={`px-3 py-1.5 rounded-md transition-all ${activeSectionTab === 'pension' ? 'bg-white dark:bg-slate-700 shadow-sm text-purple-600 dark:text-purple-400 font-bold' : 'text-gray-500'}`}>{safeT(t, 'catPensionShort', 'Vorsorge')}</button>
              </div>
          </div>

          <div className="divide-y divide-gray-100 dark:divide-slate-800/60">
              
              {/* Sektion A: Bankkonten */}
              {(activeSectionTab === 'all' || activeSectionTab === 'taxable') && accountsAssets.length > 0 && (
                  <div>
                      <div className="bg-slate-100/60 dark:bg-slate-800/60 px-6 py-3 flex justify-between items-center text-xs font-bold text-slate-700 dark:text-slate-300">
                          <span className="flex items-center gap-2"><Icon name="Building" size={12}/> {safeT(t, 'sectionTaxAccounts', 'A. BANKGUTHABEN & KONTEN')}</span>
                          <span className="font-mono">{fCur(accountsTotal)}</span>
                      </div>
                      <table className="w-full text-left text-sm">
                          <tbody className="divide-y divide-gray-100 dark:divide-slate-800/60">
                              {accountsAssets.map((a, i) => (
                                  <tr key={i} className="hover:bg-gray-50/80 dark:hover:bg-slate-800/30">
                                      <td className="p-2.5 sm:p-4 whitespace-nowrap pl-6 font-medium text-slate-800 dark:text-slate-200">{a.name}</td>
                                      <td className="p-2.5 sm:p-4 whitespace-nowrap text-center text-xs text-gray-400">{a.currency}</td>
                                      <td className="p-2.5 sm:p-4 whitespace-nowrap pr-6 text-right font-mono font-bold text-slate-800 dark:text-slate-200">{fCur(a.val)}</td>
                                  </tr>
                              ))}
                          </tbody>
                      </table>
                  </div>
              )}

              {/* Sektion B: Wertschriften */}
              {(activeSectionTab === 'all' || activeSectionTab === 'taxable') && securitiesAssets.length > 0 && (
                  <div>
                      <div className="bg-slate-100/60 dark:bg-slate-800/60 px-6 py-3 flex justify-between items-center text-xs font-bold text-slate-700 dark:text-slate-300">
                          <span className="flex items-center gap-2"><Icon name="TrendingUp" size={12}/> {safeT(t, 'sectionTaxSecurities', 'B. WERTSCHRIFTEN & KRYPTO (STEUERWERT)')}</span>
                          <span className="font-mono">{fCur(securitiesTotal)}</span>
                      </div>
                      <table className="w-full text-left text-sm">
                          <tbody className="divide-y divide-gray-100 dark:divide-slate-800/60">
                              {securitiesAssets.map((a, i) => (
                                  <tr key={i} className="hover:bg-gray-50/80 dark:hover:bg-slate-800/30">
                                      <td className="p-2.5 sm:p-4 whitespace-nowrap pl-6 font-medium text-slate-800 dark:text-slate-200">
                                          {a.name}
                                          <span className="ml-2 text-[10px] bg-gray-100 dark:bg-slate-800 px-1.5 py-0.5 rounded text-gray-500 uppercase">{a.class}</span>
                                      </td>
                                      <td className="p-2.5 sm:p-4 whitespace-nowrap text-center font-mono text-xs text-gray-500">{a.ticker}</td>
                                      <td className="p-2.5 sm:p-4 whitespace-nowrap pr-6 text-right font-mono font-bold text-slate-800 dark:text-slate-200">{fCur(a.val)}</td>
                                  </tr>
                              ))}
                          </tbody>
                      </table>
                  </div>
              )}

              {/* Sektion C: Liegenschaften */}
              {(activeSectionTab === 'all' || activeSectionTab === 'taxable') && realEstateAssets.length > 0 && (
                  <div>
                      <div className="bg-amber-50/60 dark:bg-amber-950/20 px-6 py-3 flex justify-between items-center text-xs font-bold text-amber-800 dark:text-amber-300">
                          <span className="flex items-center gap-2"><Icon name="Home" size={12}/> {safeT(t, 'sectionTaxRealEstate', 'C. LIEGENSCHAFTEN (STEUERWERT)')}</span>
                          <span className="font-mono">{fCur(realEstateTotal)}</span>
                      </div>
                      <table className="w-full text-left text-sm">
                          <tbody className="divide-y divide-gray-100 dark:divide-slate-800/60">
                              {realEstateAssets.map((a, i) => (
                                  <tr key={i} className="hover:bg-gray-50/80 dark:hover:bg-slate-800/30">
                                      <td className="p-2.5 sm:p-4 whitespace-nowrap pl-6 font-medium text-slate-800 dark:text-slate-200">{a.name}</td>
                                      <td className="p-2.5 sm:p-4 whitespace-nowrap text-center text-xs text-gray-400">{a.currency}</td>
                                      <td className="p-2.5 sm:p-4 whitespace-nowrap pr-6 text-right font-mono font-bold text-slate-800 dark:text-slate-200">{fCur(a.val)}</td>
                                  </tr>
                              ))}
                          </tbody>
                      </table>
                  </div>
              )}

              {/* Sektion D: Schulden / Hypotheken */}
              {(activeSectionTab === 'all' || activeSectionTab === 'taxable') && debtAssets.length > 0 && (
                  <div>
                      <div className="bg-red-50/60 dark:bg-red-950/20 px-6 py-3 flex justify-between items-center text-xs font-bold text-red-700 dark:text-red-400">
                          <span className="flex items-center gap-2"><Icon name="Building" size={12}/> {safeT(t, 'sectionTaxDebts', 'D. SCHULDEN & HYPOTHEKEN (STEUERABZUG)')}</span>
                          <span className="font-mono">-{fCur(debtsTotal)}</span>
                      </div>
                      <table className="w-full text-left text-sm">
                          <tbody className="divide-y divide-gray-100 dark:divide-slate-800/60">
                              {debtAssets.map((a, i) => (
                                  <tr key={i} className="hover:bg-gray-50/80 dark:hover:bg-slate-800/30">
                                      <td className="p-2.5 sm:p-4 whitespace-nowrap pl-6 font-medium text-slate-800 dark:text-slate-200">{a.name}</td>
                                      <td className="p-2.5 sm:p-4 whitespace-nowrap text-center text-xs text-gray-400">{a.currency}</td>
                                      <td className="p-2.5 sm:p-4 whitespace-nowrap pr-6 text-right font-mono font-bold text-rose-600 dark:text-rose-400">-{fCur(a.val)}</td>
                                  </tr>
                              ))}
                          </tbody>
                      </table>
                  </div>
              )}

              {/* Sektion D: Steuerfreies Vorsorgekapital */}
              {(activeSectionTab === 'all' || activeSectionTab === 'pension') && taxFreeAssets.length > 0 && (
                  <div>
                      <div className="bg-purple-50/60 dark:bg-purple-950/20 px-6 py-3 flex justify-between items-center text-xs font-bold text-purple-700 dark:text-purple-300">
                          <span className="flex items-center gap-2"><Icon name="Lock" size={12}/> {safeT(t, 'sectionTaxPensionFree', 'E. VORSORGEKAPITAL (STEUERFREI IN ANSPARPHASE)')}</span>
                          <span className="font-mono">{fCur(taxFreeTotal)}</span>
                      </div>
                      <table className="w-full text-left text-sm">
                          <tbody className="divide-y divide-gray-100 dark:divide-slate-800/60">
                              {taxFreeAssets.map((a, i) => (
                                  <tr key={i} className="hover:bg-gray-50/80 dark:hover:bg-slate-800/30">
                                      <td className="p-2.5 sm:p-4 whitespace-nowrap pl-6 font-medium text-slate-800 dark:text-slate-200">
                                          {a.name}
                                          <span className="ml-2 text-[10px] bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300 px-1.5 py-0.5 rounded uppercase">{safeT(t, 'catPensionShort', 'Vorsorge')}</span>
                                      </td>
                                      <td className="p-2.5 sm:p-4 whitespace-nowrap text-center text-xs text-gray-400">{a.currency}</td>
                                      <td className="p-2.5 sm:p-4 whitespace-nowrap pr-6 text-right font-mono font-bold text-purple-600 dark:text-purple-400">{fCur(a.val)}</td>
                                  </tr>
                              ))}
                          </tbody>
                      </table>
                  </div>
              )}

          </div>
      </div>
    </div>
  );
};

module.exports = TaxReport;