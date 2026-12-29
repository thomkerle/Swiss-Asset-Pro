/**
 * @file TradeCostSection.jsx
 * @description Dynamische, landesspezifische Transaktionskosten- & Steuersektion (RC10)
 * für Wertschriftenbuchungen (Kauf, Verkauf, Dividende) über alle 6 Länder-Packs (CH, DE, FR, IT, UK, US).
 */

const React = require('react');

const loadMod = (keySuffix, relPath) => {
  try {
    if (typeof window !== 'undefined' && window.__FinSPAModules) {
      const keys = Object.keys(window.__FinSPAModules);
      const found = keys.find(k => k === keySuffix || k.endsWith('/' + keySuffix));
      if (found && typeof window.require === 'function') return window.require(found);
    }
  } catch (e) {}
  try { return require(relPath); } catch (e) { return null; }
};

const Icon = loadMod('components/Icons.jsx', './Icons.jsx') || (() => null);
const JurisdictionRegistry = (typeof window !== 'undefined' && window.FinBundleJurisdictions)
  || loadMod('jurisdictions/JurisdictionRegistry.js', '../jurisdictions/JurisdictionRegistry.js');

const safeT = (t, key, fallback) => (t && t(key) && t(key) !== key ? t(key) : fallback);

const FIELD_META_MAP = {
  courtage: {
    baseKey: 'courtageBase',
    hintKey: 'hintCourtage',
    hintFallback: 'Broker- / Bankkommission'
  },
  stampDuty: {
    baseKey: 'stampDutyBase',
    hintKey: 'hintStampDuty',
    hintFallback: 'Umsatzabgabe / Transaktionssteuer'
  },
  otherFees: {
    baseKey: 'otherFeesBase',
    hintKey: 'hintOtherTradeFees',
    hintFallback: 'Börse / FX / Spesen'
  },
  withholdingTax: {
    baseKey: 'withholdingTaxBase',
    hintKey: 'hintWithholdingTax',
    hintFallback: 'Steuerabzug auf Brutto-Dividende'
  },
  additionalTaxRetention: {
    baseKey: 'additionalTaxRetentionBase',
    hintKey: 'hintAdditionalTaxRetention',
    hintFallback: 'Rückforderbar bei ESTV (Formular R-US 164)'
  }
};

const TradeCostSection = ({
  form,
  settings,
  isForeignCurrency,
  inputCurrencyMode,
  costDisplayCur,
  assetCurLabel,
  baseCurrency,
  activeFxRate,
  tradeAmountNum,
  totalSecCosts,
  netSettlementPreview,
  handleCostInputChange,
  applyPercentPreset,
  t
}) => {
  const uiLang = (typeof window !== 'undefined' && window.__finbundleLang) || settings?.language || 'de';
  const pack = JurisdictionRegistry?.getActiveJurisdiction
    ? JurisdictionRegistry.getActiveJurisdiction(settings)
    : null;
  const countryCode = pack?.code || settings?.homeCountry || 'CH';
  const countryFlag = pack?.flag || '';

  // Dynamische Kostenfelder aus dem aktiven Country Pack laden (Fallback: CH-Standard)
  const fields = JurisdictionRegistry?.getTradeCostFields
    ? JurisdictionRegistry.getTradeCostFields(pack, form.type, uiLang)
    : (['Kauf', 'Verkauf'].includes(form.type)
        ? [
            { key: 'courtage', labelText: safeT(t, 'feeLabelCourtage', 'Courtage') },
            {
              key: 'stampDuty',
              labelText: safeT(t, 'feeLabelStampDuty', 'Stempelsteuer'),
              presets: [{ label: '0%', rate: 0 }, { label: '0.075% CH', rate: 0.00075 }, { label: '0.15% Ausl.', rate: 0.0015 }]
            },
            { key: 'otherFees', labelText: safeT(t, 'feeLabelOtherShort', 'Sonstige Geb.') }
          ]
        : [
            {
              key: 'withholdingTax',
              labelText: safeT(t, 'feeLabelWithholdingTax', 'Quellen- / Verrechnungssteuer'),
              presets: [{ label: '0%', rate: 0 }, { label: '15% US', rate: 0.15 }, { label: '35% CH VSt', rate: 0.35 }]
            },
            { key: 'otherFees', labelText: safeT(t, 'feeLabelOtherFees', 'Sonstige Gebühren') }
          ]);

  const gridColsClass = fields.length >= 3
    ? 'grid-cols-1 sm:grid-cols-3'
    : (fields.length === 2 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1');

  const sectionTitle = form.type === 'Dividende'
    ? (countryCode === 'CH'
        ? safeT(t, 'titleChDividendCosts', 'Steuerabzüge & Gebühren (optional)')
        : `${safeT(t, 'feeLabelWithholdingTax', 'Steuerabzüge & Gebühren')} (${countryCode})`)
    : (countryCode === 'CH'
        ? safeT(t, 'titleChTradeCosts', 'Schweizer Transaktionskosten (optional)')
        : `${safeT(t, 'titleLocalTradeCosts', 'Transaktionskosten & Steuern')} (${countryCode})`);

  return (
    <div className="p-3.5 rounded-xl bg-amber-50/50 dark:bg-slate-800/50 border border-amber-200/90 dark:border-amber-800/40 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <span className="text-[11px] font-black uppercase tracking-wider text-amber-900 dark:text-amber-300 flex items-center gap-1.5">
          <Icon name="Shield" size={13} className="text-amber-600" />
          <span>{sectionTitle}</span>
          <span className="px-1.5 py-0.2 rounded bg-white/80 dark:bg-slate-900/80 border border-amber-200 dark:border-amber-800/70 text-[10px] font-mono font-bold text-slate-700 dark:text-slate-200">
            {countryFlag} {countryCode}
          </span>
        </span>
        <span className="text-[10px] text-amber-700/80 dark:text-amber-400/80 font-medium">
          {safeT(t, 'hintChCostSeparateBooking', 'Ausgefüllte Felder → eigene Gebühr-Buchung')}
        </span>
      </div>

      <div className={`grid ${gridColsClass} gap-2.5`}>
        {fields.map(field => {
          const meta = FIELD_META_MAP[field.key] || { baseKey: `${field.key}Base`, hintKey: '', hintFallback: '' };
          const inputVal = isForeignCurrency && inputCurrencyMode === 'base'
            ? (form[meta.baseKey] || '')
            : (form[field.key] || '');
          const hasPresets = Array.isArray(field.presets) && field.presets.length > 0;

          return (
            <div key={field.key}>
              <label className="block font-bold mb-1 text-[10px] uppercase text-gray-600 dark:text-gray-300 truncate" title={field.labelText}>
                {field.labelText} ({costDisplayCur})
              </label>
              <input
                type="number"
                step="any"
                min="0"
                placeholder="Optional (0.00)"
                className="w-full p-2 border border-amber-200 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-900 font-mono text-xs tabular-nums"
                value={inputVal}
                onChange={e => handleCostInputChange(field.key, meta.baseKey, e.target.value)}
              />
              {hasPresets ? (
                <div className="flex flex-wrap items-center gap-1 mt-1">
                  {field.presets.map(pr => {
                    const pctVal = Number((Number(pr.rate || 0) * 100).toFixed(4));
                    const isZero = pctVal === 0;
                    return (
                      <button
                        key={pr.label}
                        type="button"
                        onClick={() => applyPercentPreset(field.key, meta.baseKey, pctVal)}
                        className={`px-1.5 py-0.5 rounded text-[9px] font-bold cursor-pointer transition-colors ${
                          isZero
                            ? 'bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-700 text-gray-500 hover:border-amber-400'
                            : 'bg-amber-100/80 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-300 hover:bg-amber-200'
                        }`}
                        title={`${pr.label} (${pctVal}%)`}
                      >
                        {pr.label}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <span className="text-[9px] text-gray-400 block mt-0.5 truncate">
                  {field.key === 'otherFees' && form.type === 'Dividende'
                    ? safeT(t, 'hintOtherDivFees', 'ADR-Gebühr / Inkasso / FX')
                    : safeT(t, meta.hintKey, meta.hintFallback)}
                </span>
              )}
            </div>
          );
        })}
      </div>

      {/* Transparente Abrechnungsvorschau */}
      {(tradeAmountNum > 0 || totalSecCosts > 0) && (
        <div className="p-2.5 rounded-lg bg-white/90 dark:bg-slate-900/90 border border-amber-200/70 dark:border-slate-700 text-[11px] font-mono space-y-1">
          <div className="flex justify-between text-gray-500">
            <span className="font-sans">
              {form.type === 'Dividende'
                ? safeT(t, 'labelGrossDividend', 'Brutto-Dividende')
                : safeT(t, 'labelTradeValueMain', 'Kurswert (Hauptbuchung)')}:
            </span>
            <span>{tradeAmountNum.toLocaleString('de-CH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} {assetCurLabel}</span>
          </div>
          {totalSecCosts > 0 && (
            <div className="flex justify-between text-rose-600 dark:text-rose-400">
              <span className="font-sans">
                {form.type === 'Kauf'
                  ? safeT(t, 'labelExtraCostsSeparate', '+ Nebenkosten (separate Gebühr-Buchungen):')
                  : safeT(t, 'labelDeductionsSeparate', '− Abzüge (separate Gebühr-Buchungen):')}
              </span>
              <span>
                {form.type === 'Kauf' ? '+' : '−'}
                {totalSecCosts.toLocaleString('de-CH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} {assetCurLabel}
              </span>
            </div>
          )}
          <div className="flex justify-between font-black text-slate-900 dark:text-white pt-1 border-t border-gray-200 dark:border-slate-700">
            <span className="font-sans">
              {form.type === 'Kauf'
                ? safeT(t, 'labelTotalDebitInclFees', 'Total Belastung (inkl. Spesen):')
                : (form.type === 'Verkauf'
                    ? safeT(t, 'labelNetProceeds', 'Netto-Erlös:')
                    : safeT(t, 'labelNetDividend', 'Netto-Dividende:'))}
            </span>
            <span>
              {netSettlementPreview.toLocaleString('de-CH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} {assetCurLabel}
              {isForeignCurrency ? ` (≈ ${(netSettlementPreview * activeFxRate).toFixed(2)} ${baseCurrency})` : ''}
            </span>
          </div>
        </div>
      )}
    </div>
  );
};

module.exports = TradeCostSection;
