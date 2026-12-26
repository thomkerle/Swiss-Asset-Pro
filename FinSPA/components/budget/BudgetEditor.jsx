const React = require('react');
const { useMemo } = React;

const getRequire = () => { try { return require; } catch (e) { return () => ({}); } };
const safeRequire = getRequire();
const Icon = safeRequire('../Icons.jsx') || window.Icon || (({name}) => <span>[{name}]</span>);
const ReportHeader = safeRequire('../ReportHeader.jsx') || window.ReportHeader || (({ title, subtitle, isTreeVisible, setIsTreeVisible }) => (
  <div className="mb-8 border-b border-gray-200 dark:border-slate-800 pb-4">
    <h2 className="text-3xl font-extrabold text-gray-900 dark:text-white flex items-center gap-2">
       {!isTreeVisible && setIsTreeVisible && <Icon name="ChevronRight" size={24} className="cursor-pointer text-gray-400 hover:text-gray-600 print-hide" onClick={() => setIsTreeVisible(true)} />}
       {title}
    </h2>
    <p className="text-gray-500 mt-2">{subtitle}</p>
  </div>
));

const BudgetEditor = ({ data, selectedNode, setSelectedNode, updateTreeData, fCur, t, isTreeVisible, setIsTreeVisible }) => {
    const safeT = (key, fallback) => (t && t(key) && t(key) !== key ? t(key) : fallback);
    const baseCurrency = data?.settings?.baseCurrency || 'CHF';
    const formatMoney = (val) => (fCur ? fCur(val, baseCurrency) : `${Number(val || 0).toFixed(2)} ${baseCurrency}`);

    const getMonthlyAmount = (amt, freq) => {
        const f = String(freq || 'monthly').toLowerCase();
        const a = Number(amt) || 0;
        if (f === 'yearly' || f === 'jährlich') return a / 12;
        if (f === 'semi-annually' || f === 'half-yearly' || f === 'halbjährlich') return a / 6;
        if (f === 'quarterly' || f === 'vierteljährlich') return a / 3;
        if (f === 'weekly' || f === 'wöchentlich') return (a * 52) / 12;
        if (f === 'bi-weekly' || f === 'zweiwöchentlich') return (a * 26) / 12;
        return a;
    };

    const isIncome = selectedNode?.budgetType === 'incomeSources';
    const isSub = selectedNode?.budgetType === 'subscriptions';
    const normalizedMonthly = getMonthlyAmount(selectedNode?.amount, selectedNode?.frequency);
    const quarterlyAmt = normalizedMonthly * 3;
    const yearlyAmt = normalizedMonthly * 12;
    const fiveYearAmt = yearlyAmt * 5;
    // 5-Jahres-Opportunitätswert bei 6% p.a. monatlich investiert
    const monthlyRate6 = 0.06 / 12;
    const fiveYearInvested6Pct = normalizedMonthly > 0
        ? normalizedMonthly * ((Math.pow(1 + monthlyRate6, 60) - 1) / monthlyRate6)
        : 0;

    // Kontext-Quoten aus dem gesamten Budget
    const { shareOfIncomePct, shareOfOutflowsPct } = useMemo(() => {
        if (!data?.budget) return { shareOfIncomePct: null, shareOfOutflowsPct: null };
        const totInc = (data.budget.incomeSources || []).reduce((s, i) => s + getMonthlyAmount(i.amount, i.frequency), 0);
        const totOut = [...(data.budget.expenses || []), ...(data.budget.subscriptions || [])]
            .reduce((s, i) => s + getMonthlyAmount(i.amount, i.frequency), 0);
        return {
            shareOfIncomePct: totInc > 0 ? (normalizedMonthly / totInc) * 100 : null,
            shareOfOutflowsPct: (!isIncome && totOut > 0) ? (normalizedMonthly / totOut) * 100 : null
        };
    }, [data?.budget, normalizedMonthly, isIncome]);

    const handleInlineUpdate = (key, val) => {
        if (!updateTreeData || !data?.budget || !selectedNode?.id) return;
        let foundGroup = null;
        let foundIdx = -1;
        ['incomeSources', 'expenses', 'subscriptions'].forEach(grp => {
            const idx = (data.budget[grp] || []).findIndex(i => i.id === selectedNode.id);
            if (idx > -1) {
                foundGroup = grp;
                foundIdx = idx;
            }
        });
        if (foundGroup) {
            const nextArr = [...data.budget[foundGroup]];
            nextArr[foundIdx] = { ...nextArr[foundIdx], [key]: val };
            updateTreeData({ budget: { ...data.budget, [foundGroup]: nextArr } });
            if (setSelectedNode) setSelectedNode(prev => ({ ...prev, [key]: val }));
        }
    };

    const handleDeleteItem = () => {
        if (!updateTreeData || !data?.budget || !selectedNode?.id) return;
        if (!window.confirm(`${safeT('deleteNodeConfirmPrefix', 'Möchten Sie')} "${selectedNode.name}" ${safeT('deleteNodeConfirmSuffix', 'wirklich löschen?')}`)) return;
        const newBudget = { ...data.budget };
        ['incomeSources', 'expenses', 'subscriptions'].forEach(grp => {
            newBudget[grp] = (newBudget[grp] || []).filter(i => i.id !== selectedNode.id);
        });
        updateTreeData({ budget: newBudget });
        if (setSelectedNode) setSelectedNode(null);
        if (typeof window !== 'undefined' && window.showToast) {
            window.showToast(safeT('msgDeletedPermanent', 'Budget-Posten gelöscht'), 'success');
        }
    };

    const groupBadgeLabel = isIncome
        ? safeT('labelIncomeShort', 'Einnahme')
        : (isSub ? safeT('labelSubShort', 'Abonnement') : safeT('labelExpenseShort', 'Ausgabe'));

    const groupBadgeCls = isIncome
        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
        : (isSub ? 'bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300' : 'bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300');

    const headerTitle = (
        <span className="flex flex-wrap items-center gap-2.5">
            <span className={`px-2.5 py-0.5 rounded-lg text-xs font-black uppercase tracking-wider ${groupBadgeCls}`}>
                {groupBadgeLabel}
            </span>
            <span>{selectedNode?.name || safeT('unknown', 'Unbenannt')}</span>
        </span>
    );

    const headerSubtitle = safeT('budgetEditorSub', 'Direkte Bearbeitung & mehrjährige Kosten-/Ertragsanalyse dieses Budget-Postens.');

    const freqOptions = [
        { id: 'monthly', label: safeT('freqMonthly', 'Monatlich') },
        { id: 'quarterly', label: safeT('freqQuarterly', 'Vierteljährlich') },
        { id: 'semi-annually', label: safeT('freqSemiAnnually', 'Halbjährlich') },
        { id: 'yearly', label: safeT('freqYearly', 'Jährlich') }
    ];

    const ruleOptions = [
        { id: 'needs', label: safeT('ruleNeedsFix', 'Needs (Fixkosten)'), activeCls: 'bg-rose-600 text-white border-rose-600' },
        { id: 'wants', label: safeT('ruleWantsLife', 'Wants (Lifestyle)'), activeCls: 'bg-orange-500 text-white border-orange-500' },
        { id: 'savings', label: safeT('ruleSavingsSave', 'Savings (Sparen)'), activeCls: 'bg-emerald-600 text-white border-emerald-600' }
    ];

    const normalizedFreqKey = (() => {
        const f = String(selectedNode?.frequency || 'monthly').toLowerCase();
        if (f === 'yearly' || f === 'jährlich') return 'yearly';
        if (f === 'semi-annually' || f === 'half-yearly' || f === 'halbjährlich') return 'semi-annually';
        if (f === 'quarterly' || f === 'vierteljährlich') return 'quarterly';
        return 'monthly';
    })();

    const canInlineEdit = Boolean(updateTreeData && data?.budget);

    return (
        <div className="w-full px-3 sm:px-5 lg:px-8 pb-12 relative h-full overflow-auto finspa-scrollbar">
            {/* Zurück-Navigation & Schnell-Löschen */}
            <div className="pt-4 pb-3 flex items-center justify-between gap-2 print-hide">
                <button
                    type="button"
                    onClick={() => setSelectedNode && setSelectedNode(null)}
                    className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-gray-500 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer"
                >
                    <Icon name="ChevronLeft" size={15} />
                    {safeT('backToDashboard', 'Zurück zum Budget Dashboard')}
                </button>

                {canInlineEdit && (
                    <button
                        type="button"
                        onClick={handleDeleteItem}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-rose-600 dark:text-rose-400 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-950/70 border border-rose-200 dark:border-rose-800/60 transition-colors cursor-pointer"
                    >
                        <Icon name="Trash" size={13} />
                        <span>{safeT('btnDelete', 'Löschen')}</span>
                    </button>
                )}
            </div>

            <ReportHeader
                title={headerTitle}
                subtitle={headerSubtitle}
                iconName={isIncome ? 'TrendingUp' : (isSub ? 'RefreshCw' : 'CreditCard')}
                iconColor={isIncome ? 'text-emerald-600' : (isSub ? 'text-purple-600' : 'text-blue-600')}
                iconBg={isIncome ? 'bg-emerald-100' : (isSub ? 'bg-purple-100' : 'bg-blue-100')}
                isTreeVisible={isTreeVisible}
                setIsTreeVisible={setIsTreeVisible}
                t={t}
            />

            {/* ZEITHORIZONT-KPI-ZEILE */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6">
                <div className="p-4 sm:p-5 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl shadow-sm border-b-4 border-b-blue-500">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-1">{safeT('colMonthlyNorm', 'Pro Monat')}</div>
                    <div className={`text-lg sm:text-2xl font-black font-mono tabular-nums truncate ${isIncome ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-900 dark:text-white'}`}>
                        {isIncome ? '+' : ''}{formatMoney(normalizedMonthly)}
                    </div>
                    {shareOfIncomePct !== null && (
                        <div className="text-[11px] text-gray-400 mt-1 font-mono">
                            {shareOfIncomePct.toFixed(1)}% {safeT('percentOfIncome', 'vom Einkommen')}
                        </div>
                    )}
                </div>

                <div className="p-4 sm:p-5 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl shadow-sm border-b-4 border-b-indigo-500">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-1">{safeT('freqQuarterly', 'Pro Quartal')}</div>
                    <div className="text-lg sm:text-2xl font-black font-mono tabular-nums text-slate-900 dark:text-white truncate">
                        {formatMoney(quarterlyAmt)}
                    </div>
                    {shareOfOutflowsPct !== null && (
                        <div className="text-[11px] text-gray-400 mt-1 font-mono">
                            {shareOfOutflowsPct.toFixed(1)}% {safeT('percentOfOutflows', 'aller Abflüsse')}
                        </div>
                    )}
                </div>

                <div className="p-4 sm:p-5 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl shadow-sm border-b-4 border-b-emerald-500">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-1">{safeT('colAnnualNorm', 'Pro Jahr (12M)')}</div>
                    <div className="text-lg sm:text-2xl font-black font-mono tabular-nums text-slate-900 dark:text-white truncate">
                        {formatMoney(yearlyAmt)}
                    </div>
                    <div className="text-[11px] text-gray-400 mt-1 truncate">
                        {safeT('labelEnteredAmount', 'Erfasst')}: {formatMoney(selectedNode?.amount || 0)}
                    </div>
                </div>

                <div className="p-4 sm:p-5 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl shadow-sm border-b-4 border-b-amber-500">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-1">
                        {isIncome ? safeT('label5YearTotal', '5-Jahres-Summe') : safeT('label5YearImpact', '5-Jahres-Effekt')}
                    </div>
                    <div className="text-lg sm:text-2xl font-black font-mono tabular-nums text-amber-600 dark:text-amber-400 truncate">
                        {formatMoney(fiveYearAmt)}
                    </div>
                    {!isIncome && fiveYearInvested6Pct > 0 && (
                        <div className="text-[10px] text-gray-400 mt-1 font-mono truncate" title={safeT('tooltipOpportunity6Pct', 'Endwert nach 5 Jahren bei 6% p.a. Rendite')}>
                            @6% p.a.: {formatMoney(fiveYearInvested6Pct)}
                        </div>
                    )}
                </div>
            </div>

            {/* DIREKTE INLINE-BEARBEITUNG */}
            <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 shadow-sm space-y-5">
                <h3 className="font-bold text-sm uppercase tracking-wider text-gray-500 flex items-center gap-2 border-b border-gray-100 dark:border-slate-800 pb-3">
                    <Icon name="Edit3" size={14} className="text-blue-500" />
                    {safeT('titleBudgetDetailsEdit', 'Details & Parameter bearbeiten')}
                </h3>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div>
                        <label className="block text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1.5">
                            {safeT('budgetName', 'Bezeichnung')}
                        </label>
                        <input
                            type="text"
                            disabled={!canInlineEdit}
                            value={selectedNode?.name || ''}
                            onChange={e => handleInlineUpdate('name', e.target.value)}
                            className="w-full p-2.5 px-3 border border-gray-300 dark:border-slate-700 rounded-xl bg-gray-50 dark:bg-slate-800 text-slate-900 dark:text-white font-semibold text-sm outline-none focus:ring-2 focus:ring-blue-500"
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1.5">
                            {safeT('budgetAmount', 'Betrag')} ({baseCurrency})
                        </label>
                        <input
                            type="number"
                            step="any"
                            disabled={!canInlineEdit}
                            value={selectedNode?.amount ?? ''}
                            onChange={e => handleInlineUpdate('amount', e.target.value === '' ? '' : Number(e.target.value))}
                            className="w-full p-2.5 px-3 border border-gray-300 dark:border-slate-700 rounded-xl bg-gray-50 dark:bg-slate-800 text-slate-900 dark:text-white font-mono font-bold text-sm outline-none focus:ring-2 focus:ring-blue-500 tabular-nums"
                        />
                    </div>
                </div>

                {/* Frequenz-Auswahl als schnelle Pills */}
                <div>
                    <label className="block text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-2">
                        {safeT('budgetFreq', 'Frequenz')}
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {freqOptions.map(opt => (
                            <button
                                key={opt.id}
                                type="button"
                                disabled={!canInlineEdit}
                                onClick={() => handleInlineUpdate('frequency', opt.id)}
                                className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                                    normalizedFreqKey === opt.id
                                        ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                                        : 'bg-gray-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-gray-200 dark:border-slate-700 hover:border-blue-400'
                                }`}
                            >
                                {opt.label}
                            </button>
                        ))}
                    </div>
                </div>

                {/* 50/30/20 Kategorie & Kündigungsfrist (nur für Ausgaben & Abos relevant) */}
                {!isIncome && (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 pt-2 border-t border-gray-100 dark:border-slate-800">
                        <div>
                            <label className="block text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-2">
                                {safeT('budgetRuleCat', '50/30/20 Kategorie')}
                            </label>
                            <div className="grid grid-cols-3 gap-2">
                                {ruleOptions.map(opt => {
                                    const active = (selectedNode?.ruleCategory || 'needs') === opt.id;
                                    return (
                                        <button
                                            key={opt.id}
                                            type="button"
                                            disabled={!canInlineEdit}
                                            onClick={() => handleInlineUpdate('ruleCategory', opt.id)}
                                            className={`py-2 px-2 rounded-xl text-xs font-bold border transition-all cursor-pointer truncate ${
                                                active
                                                    ? `${opt.activeCls} shadow-xs`
                                                    : 'bg-gray-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-gray-200 dark:border-slate-700 hover:border-blue-400'
                                            }`}
                                        >
                                            {opt.label}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-2">
                                {safeT('budgetNotice', 'Kündigungsfrist (Optional)')}
                            </label>
                            <input
                                type="text"
                                disabled={!canInlineEdit}
                                value={selectedNode?.noticePeriod || ''}
                                onChange={e => handleInlineUpdate('noticePeriod', e.target.value)}
                                placeholder={safeT('placeholderNoticeExample', 'z.B. 3 Monate auf Ende Quartal')}
                                className="w-full p-2.5 px-3 border border-gray-300 dark:border-slate-700 rounded-xl bg-gray-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm outline-none focus:ring-2 focus:ring-amber-500"
                            />
                        </div>
                    </div>
                )}

                {/* Optionale Notiz */}
                <div>
                    <label className="block text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1.5">
                        {safeT('labelNotesOptional', 'Notiz / Vertragshinweis (Optional)')}
                    </label>
                    <input
                        type="text"
                        disabled={!canInlineEdit}
                        value={selectedNode?.note || ''}
                        onChange={e => handleInlineUpdate('note', e.target.value)}
                        placeholder={safeT('placeholderBudgetNote', 'z.B. Vertragsnummer, Zahlungsdatum oder Sparziel...')}
                        className="w-full p-2.5 px-3 border border-gray-300 dark:border-slate-700 rounded-xl bg-gray-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm outline-none focus:ring-2 focus:ring-blue-500"
                    />
                </div>
            </div>
        </div>
    );
};

module.exports = BudgetEditor;
