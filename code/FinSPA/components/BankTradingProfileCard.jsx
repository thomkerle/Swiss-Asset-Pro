/**
 * @file BankTradingProfileCard.jsx
 * @description Ausgelagerte Gebühren- & Handelsprofil-Karte für Banken/Broker im PropertyEditor (RC10).
 * Lädt landesspezifische Broker-Presets und Transaktionssteuer-Regeln dynamisch aus JurisdictionRegistry.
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

const BankTradingProfileCard = ({ selectedNode, data, baseCurrency, handleBankPropChange, safeT }) => {
  const uiLang = (typeof window !== 'undefined' && window.__finbundleLang) || data?.settings?.language || 'de';
  const isAgentEnabled = Boolean(data?.settings?.tradingAgentEnabled);
  const pack = JurisdictionRegistry?.getActiveJurisdiction
    ? JurisdictionRegistry.getActiveJurisdiction(data?.settings)
    : null;
  const countryCode = pack?.code || data?.settings?.homeCountry || 'CH';
  const countryFlag = pack?.flag || '';

  const presets = JurisdictionRegistry?.getBrokerPresets
    ? JurisdictionRegistry.getBrokerPresets(pack, uiLang)
    : [
        {
          id: 'bank_ch',
          labelText: 'CH Bank (45+)',
          profile: { instituteType: 'bank', tradingAllowed: true, feeCurrency: baseCurrency, minFee: 45, feePercent: 0.4, maxFee: 250, stampDutyCH: true, fxSpreadPercent: 1.25, minOrderVolume: 4500 }
        },
        {
          id: 'broker_ch',
          labelText: 'Broker (1–10)',
          profile: { instituteType: 'broker', tradingAllowed: true, feeCurrency: baseCurrency, minFee: 2, feePercent: 0.1, maxFee: 10, stampDutyCH: false, fxSpreadPercent: 0.25, minOrderVolume: 500 }
        },
        {
          id: 'readonly',
          labelText: 'Read-Only',
          profile: { instituteType: 'pension_readonly', tradingAllowed: false, feeCurrency: baseCurrency, minFee: 0, feePercent: 0, maxFee: 0, stampDutyCH: false, fxSpreadPercent: 0, minOrderVolume: 0 }
        }
      ];

  const defaultBankProfile = presets.find(p => p.profile?.instituteType === 'bank')?.profile || presets[0]?.profile || {
    instituteType: 'bank',
    tradingAllowed: true,
    feeCurrency: baseCurrency,
    minFee: 45,
    feePercent: 0.4,
    maxFee: 250,
    stampDutyCH: countryCode === 'CH',
    fxSpreadPercent: 1.25,
    minOrderVolume: 4500
  };

  const tp = selectedNode.tradingProfile || {
    ...defaultBankProfile,
    feeCurrency: defaultBankProfile.feeCurrency || baseCurrency,
    notes: ''
  };

  const updateTp = (patch) => {
    const next = { ...tp, ...patch };
    if (patch.instituteType === 'pension_readonly') next.tradingAllowed = false;
    handleBankPropChange('tradingProfile', next);
  };

  const txTaxRule = pack?.taxRules?.transactionTax;
  const showTxTaxToggle = countryCode === 'CH' || Boolean(txTaxRule?.enabled);
  const txTaxLabel = countryCode === 'CH'
    ? safeT('propChStampDuty', 'CH Stempelsteuer')
    : (JurisdictionRegistry?.getLocalizedLabel ? JurisdictionRegistry.getLocalizedLabel(txTaxRule?.name, uiLang, 'Transaktionssteuer') : 'Transaktionssteuer');

  const calcSampleFee = (vol) => {
    if (!tp.tradingAllowed || tp.instituteType === 'pension_readonly') return 0;
    if (JurisdictionRegistry?.calculateLocalOrderCosts) {
      const res = JurisdictionRegistry.calculateLocalOrderCosts(pack, tp, vol, {
        isDomestic: countryCode !== 'CH',
        needsFx: false,
        isBuy: true
      });
      return res.totalCost;
    }
    let brk = Math.max(Number(tp.minFee || 0), vol * (Number(tp.feePercent || 0) / 100));
    if (Number(tp.maxFee || 0) > 0) brk = Math.min(Number(tp.maxFee), brk);
    const stamp = tp.stampDutyCH ? vol * 0.0015 : 0;
    return Number((brk + stamp).toFixed(2));
  };

  const presetBtnStyle = (preset) => {
    const tType = preset.profile?.instituteType;
    if (tType === 'broker') {
      return 'bg-emerald-100 hover:bg-emerald-200 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800';
    }
    if (tType === 'pension_readonly') {
      return 'bg-slate-200 hover:bg-slate-300 dark:bg-slate-700 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-600';
    }
    return 'bg-amber-100 hover:bg-amber-200 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300 border-amber-200 dark:border-amber-800';
  };

  return (
    <div className="p-3 bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/60 rounded-xl space-y-2.5 shadow-xs">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
          <Icon name="TrendingUp" size={13} className="text-emerald-600 dark:text-emerald-400" />
          <span>{safeT('propTradingProfileTitle', 'Gebühren- & Handelsprofil')}</span>
        </div>
        <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded bg-white/80 dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300">
          {countryFlag} {countryCode}
        </span>
      </div>

      {!isAgentEnabled && (
        <p className="text-[10px] text-gray-500 dark:text-gray-400 leading-tight">
          {safeT('propTradingAgentDisabledHint', 'Tipp: Aktiviere den Trading Agent unter Einstellungen → KI-Assistent. Du kannst das Gebührenprofil bereits jetzt vorab pflegen.')}
        </p>
      )}

      {/* Landesspezifische Schnell-Presets */}
      <div className="grid grid-cols-3 gap-1">
        {presets.slice(0, 3).map(preset => (
          <button
            key={preset.id}
            type="button"
            onClick={() => handleBankPropChange('tradingProfile', {
              ...preset.profile,
              feeCurrency: preset.profile.feeCurrency || baseCurrency,
              notes: preset.labelText
            })}
            className={`py-1 px-1.5 rounded-md text-[9px] font-bold border cursor-pointer truncate transition-colors ${presetBtnStyle(preset)}`}
            title={`${preset.labelText} (Min. ${preset.profile.minFee} ${preset.profile.feeCurrency}, ${preset.profile.feePercent}%, FX ${preset.profile.fxSpreadPercent}%)`}
          >
            {preset.labelText}
          </button>
        ))}
      </div>

      <div>
        <label className="block text-[10px] font-bold text-gray-600 dark:text-gray-300 uppercase mb-0.5">
          {safeT('propInstituteType', 'Institutstyp')}
        </label>
        <select
          value={tp.instituteType || 'bank'}
          onChange={e => updateTp({ instituteType: e.target.value, tradingAllowed: e.target.value !== 'pension_readonly' })}
          className="w-full p-1.5 border border-emerald-200 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-xs font-semibold"
        >
          <option value="bank">{safeT('optInstTypeBank', 'Hausbank (höhere Courtage)')}</option>
          <option value="broker">{safeT('optInstTypeBroker', 'Online- / Neo-Broker (tiefe Courtage)')}</option>
          <option value="pension_readonly">{safeT('optInstTypeReadOnly', 'Vorsorge / Gebunden (Read-Only)')}</option>
        </select>
      </div>

      <label className="flex items-center gap-2 p-1.5 px-2 bg-white dark:bg-slate-900 border border-emerald-200/80 dark:border-slate-700 rounded-lg cursor-pointer">
        <input
          type="checkbox"
          checked={Boolean(tp.tradingAllowed && tp.instituteType !== 'pension_readonly')}
          disabled={tp.instituteType === 'pension_readonly'}
          onChange={e => updateTp({ tradingAllowed: e.target.checked })}
          className="w-3.5 h-3.5 accent-emerald-600 rounded"
        />
        <span className="text-[11px] font-semibold text-slate-800 dark:text-slate-200">
          {safeT('propTradingAllowed', 'Handelsideen für dieses Institut erlauben')}
        </span>
      </label>

      {tp.tradingAllowed && tp.instituteType !== 'pension_readonly' && (
        <>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[9px] font-bold text-gray-500 uppercase mb-0.5">{safeT('propMinFee', 'Min. Courtage')} ({tp.feeCurrency || baseCurrency})</label>
              <input type="number" step="0.5" min="0" value={tp.minFee ?? ''} onChange={e => updateTp({ minFee: Number(e.target.value) })} className="w-full p-1.5 px-2 border border-gray-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-xs font-mono tabular-nums" />
            </div>
            <div>
              <label className="block text-[9px] font-bold text-gray-500 uppercase mb-0.5">{safeT('propFeePercent', 'Courtage (%)')}</label>
              <input type="number" step="0.05" min="0" value={tp.feePercent ?? ''} onChange={e => updateTp({ feePercent: Number(e.target.value) })} className="w-full p-1.5 px-2 border border-gray-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-xs font-mono tabular-nums" />
            </div>
            <div>
              <label className="block text-[9px] font-bold text-gray-500 uppercase mb-0.5">{safeT('propMaxFee', 'Max. Courtage (0=∞)')}</label>
              <input type="number" step="1" min="0" value={tp.maxFee ?? ''} onChange={e => updateTp({ maxFee: Number(e.target.value) })} className="w-full p-1.5 px-2 border border-gray-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-xs font-mono tabular-nums" />
            </div>
            <div>
              <label className="block text-[9px] font-bold text-gray-500 uppercase mb-0.5">{safeT('propFxSpread', 'FX-Wechselgebühr (%)')}</label>
              <input type="number" step="0.05" min="0" value={tp.fxSpreadPercent ?? ''} onChange={e => updateTp({ fxSpreadPercent: Number(e.target.value) })} className="w-full p-1.5 px-2 border border-gray-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-xs font-mono tabular-nums" />
            </div>
          </div>

          <div className={`grid ${showTxTaxToggle ? 'grid-cols-2' : 'grid-cols-1'} gap-2 items-end`}>
            <div>
              <label className="block text-[9px] font-bold text-gray-500 uppercase mb-0.5">{safeT('propMinOrderVolume', 'Min. Ordervolumen')}</label>
              <input type="number" step="100" min="0" value={tp.minOrderVolume ?? ''} onChange={e => updateTp({ minOrderVolume: Number(e.target.value) })} className="w-full p-1.5 px-2 border border-gray-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-xs font-mono tabular-nums" />
            </div>
            {showTxTaxToggle && (
              <label className="flex items-center gap-1.5 p-1.5 px-2 bg-white dark:bg-slate-900 border border-gray-300 dark:border-slate-600 rounded-md cursor-pointer h-[30px]" title={txTaxLabel}>
                <input type="checkbox" checked={Boolean(tp.stampDutyCH)} onChange={e => updateTp({ stampDutyCH: e.target.checked })} className="w-3.5 h-3.5 accent-emerald-600 rounded" />
                <span className="text-[10px] font-bold text-slate-700 dark:text-slate-200 truncate">{txTaxLabel}</span>
              </label>
            )}
          </div>

          <div>
            <label className="block text-[9px] font-bold text-gray-500 uppercase mb-0.5">{safeT('propTradingAgentNote', 'Notiz für Trading Agent')}</label>
            <input type="text" placeholder={safeT('placeholderTradingAgentNote', 'z.B. Nur ETF-Sparpläne oder grössere Orders')} value={tp.notes || ''} onChange={e => updateTp({ notes: e.target.value })} className="w-full p-1.5 px-2 border border-gray-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-900 text-xs" />
          </div>

          {/* Live-Beispielrechnung */}
          <div className="p-2 rounded-lg bg-white/90 dark:bg-slate-900/90 border border-emerald-200/70 dark:border-slate-700 text-[10px] font-mono space-y-0.5">
            <div className="font-sans font-bold text-gray-500 uppercase text-[9px] mb-1">
              {safeT('propSampleCostsTitle', 'Beispielkosten')} ({countryCode}, {tp.feeCurrency || baseCurrency})
            </div>
            {[1000, 5000, 10000].map(v => {
              const f = calcSampleFee(v);
              const pct = ((f / v) * 100).toFixed(2);
              return (
                <div key={v} className="flex justify-between">
                  <span className="text-gray-500">{v.toLocaleString('de-CH')} {tp.feeCurrency || baseCurrency}:</span>
                  <span className={`font-bold ${Number(pct) > 1.25 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                    {f.toFixed(2)} ({pct}%)
                  </span>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
};

module.exports = BankTradingProfileCard;
