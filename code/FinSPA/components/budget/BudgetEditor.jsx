/**
 * @file BudgetEditor.jsx
 * @description FinBundle Pro RC10 Budget-Posten-Editor im einheitlichen App-Design:
 * - Einheitlicher App-Header (TreeView-Toggle, Gruppen-Badge, Auto-Save, Zurück, Duplizieren, Löschen)
 * - 4 Zeithorizont-KPIs (Monat, Quartal, Jahr, 5-Jahres-Effekt inkl. 6%-Opportunitätswert)
 * - 2-Spalten-Layout: Inline-Bearbeitung inkl. Gruppenwechsel & 6 Frequenzen links,
 *   Budget-Kontext, Anteils-Balken, 10-Jahres-Projektion & Geschwister-Schnellwechsel rechts.
 */

const React = require('react');
const { useMemo } = React;

const getRequire = () => { try { return require; } catch (e) { return () => ({}); } };
const safeRequire = getRequire();
const Icon = safeRequire('../Icons.jsx') || (typeof window !== 'undefined' && window.Icon) || (({ name }) => <span>[{name}]</span>);
const DataEngine = safeRequire('../../data/DataEngine.jsx') || (typeof window !== 'undefined' && window.__FinSPAModules?.['data/DataEngine.jsx']?.exports) || {};
const generateId = DataEngine.generateId || (() => 'bg_' + Math.random().toString(36).slice(2, 10));

const BudgetEditor = ({ data, selectedNode, setSelectedNode, updateTreeData, fCur, t, isTreeVisible, setIsTreeVisible, setModalObj, activePlatform = null }) => {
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

    const currentGroup = selectedNode?.budgetType || 'expenses';
    const isIncome = currentGroup === 'incomeSources';
    const isSub = currentGroup === 'subscriptions';
    const normalizedMonthly = getMonthlyAmount(selectedNode?.amount, selectedNode?.frequency);
    const quarterlyAmt = normalizedMonthly * 3;
    const yearlyAmt = normalizedMonthly * 12;
    const fiveYearAmt = yearlyAmt * 5;
    const tenYearAmt = yearlyAmt * 10;

    // Opportunitätswert bei 6% p.a. monatlich investiert
    const monthlyRate6 = 0.06 / 12;
    const fiveYearInvested6Pct = normalizedMonthly > 0
        ? normalizedMonthly * ((Math.pow(1 + monthlyRate6, 60) - 1) / monthlyRate6)
        : 0;
    const tenYearInvested6Pct = normalizedMonthly > 0
        ? normalizedMonthly * ((Math.pow(1 + monthlyRate6, 120) - 1) / monthlyRate6)
        : 0;

    // Kontext-Quoten & Geschwister-Posten aus dem gesamten Budget
    const {
        totalMonthlyIncome,
        totalMonthlyOutflows,
        shareOfIncomePct,
        shareOfOutflowsPct,
        shareOfGroupPct,
        siblingItems
    } = useMemo(() => {
        if (!data?.budget) {
            return {
                totalMonthlyIncome: 0,
                totalMonthlyOutflows: 0,
                shareOfIncomePct: null,
                shareOfOutflowsPct: null,
                shareOfGroupPct: null,
                siblingItems: []
            };
        }
        const incList = data.budget.incomeSources || [];
        const expList = data.budget.expenses || [];
        const subList = data.budget.subscriptions || [];
        const totInc = incList.reduce((s, i) => s + getMonthlyAmount(i.amount, i.frequency), 0);
        const totOut = [...expList, ...subList].reduce((s, i) => s + getMonthlyAmount(i.amount, i.frequency), 0);
        const grpList = data.budget[currentGroup] || [];
        const totGrp = grpList.reduce((s, i) => s + getMonthlyAmount(i.amount, i.frequency), 0);

        const sortedSiblings = [...grpList]
            .map(item => ({
                ...item,
                _monthly: getMonthlyAmount(item.amount, item.frequency)
            }))
            .sort((a, b) => b._monthly - a._monthly);

        return {
            totalMonthlyIncome: totInc,
            totalMonthlyOutflows: totOut,
            shareOfIncomePct: totInc > 0 ? (normalizedMonthly / totInc) * 100 : null,
            shareOfOutflowsPct: (!isIncome && totOut > 0) ? (normalizedMonthly / totOut) * 100 : null,
            shareOfGroupPct: totGrp > 0 ? (normalizedMonthly / totGrp) * 100 : null,
            siblingItems: sortedSiblings
        };
    }, [data?.budget, currentGroup, normalizedMonthly, isIncome]);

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

    const handleMoveGroup = (targetGroup) => {
        if (!updateTreeData || !data?.budget || !selectedNode?.id || targetGroup === currentGroup) return;
        let foundGroup = null;
        let itemObj = null;
        ['incomeSources', 'expenses', 'subscriptions'].forEach(grp => {
            const found = (data.budget[grp] || []).find(i => i.id === selectedNode.id);
            if (found) {
                foundGroup = grp;
                itemObj = found;
            }
        });
        if (!foundGroup || !itemObj || foundGroup === targetGroup) return;

        const nextBudget = { ...data.budget };
        nextBudget[foundGroup] = (nextBudget[foundGroup] || []).filter(i => i.id !== selectedNode.id);
        const movedItem = {
            ...itemObj,
            ruleCategory: targetGroup === 'incomeSources' ? undefined : (itemObj.ruleCategory || 'needs')
        };
        nextBudget[targetGroup] = [...(nextBudget[targetGroup] || []), movedItem];

        updateTreeData({ budget: nextBudget });
        if (setSelectedNode) setSelectedNode({ ...movedItem, budgetType: targetGroup });
        if (typeof window !== 'undefined' && window.showToast) {
            window.showToast(safeT('budgetMovedGroupToast', 'Budget-Posten verschoben'), 'success');
        }
    };

    const handleDuplicateItem = () => {
        if (!updateTreeData || !data?.budget || !selectedNode?.id) return;
        const grpArr = data.budget[currentGroup] || [];
        const srcItem = grpArr.find(i => i.id === selectedNode.id) || selectedNode;
        const copyItem = {
            ...srcItem,
            id: generateId(),
            name: `${srcItem.name || safeT('unknown', 'Unbenannt')} (Kopie)`
        };
        delete copyItem.budgetType;
        const nextBudget = {
            ...data.budget,
            [currentGroup]: [...grpArr, copyItem]
        };
        updateTreeData({ budget: nextBudget });
        if (setSelectedNode) setSelectedNode({ ...copyItem, budgetType: currentGroup });
        if (typeof window !== 'undefined' && window.showToast) {
            window.showToast(safeT('budgetDuplicatedToast', 'Budget-Posten dupliziert'), 'success');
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
        : (isSub ? safeT('labelSubShort', 'Abo') : safeT('labelExpenseShort', 'Ausgabe'));

    const groupBadgeCls = isIncome
        ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/60'
        : (isSub
            ? 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800/60'
            : 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-800/60');

    const headerIconTileCls = isIncome
        ? 'bg-emerald-600 shadow-emerald-600/20'
        : (isSub ? 'bg-indigo-600 shadow-indigo-600/20' : 'bg-blue-600 shadow-blue-600/20');

    const groupOptions = [
        { id: 'incomeSources', label: safeT('labelIncomeShort', 'Einnahme'), icon: 'TrendingUp' },
        { id: 'expenses', label: safeT('labelExpenseShort', 'Ausgabe'), icon: 'CreditCard' },
        { id: 'subscriptions', label: safeT('labelSubShort', 'Abo'), icon: 'RefreshCw' }
    ];

    const freqOptions = [
        { id: 'monthly', label: safeT('freqMonthly', 'Monatlich') },
        { id: 'quarterly', label: safeT('freqQuarterly', 'Vierteljährlich') },
        { id: 'semi-annually', label: safeT('freqSemiAnnually', 'Halbjährlich') },
        { id: 'yearly', label: safeT('freqYearly', 'Jährlich') },
        { id: 'weekly', label: safeT('freqWeekly', 'Wöchentlich') },
        { id: 'bi-weekly', label: safeT('freqBiWeekly', 'Alle 2 Wochen') }
    ];

    const ruleOptions = [
        { id: 'needs', label: safeT('ruleNeedsFix', 'Needs (Fixkosten)'), activeCls: 'bg-rose-600 text-white border-rose-600 shadow-xs' },
        { id: 'wants', label: safeT('ruleWantsLife', 'Wants (Lifestyle)'), activeCls: 'bg-amber-600 text-white border-amber-600 shadow-xs' },
        { id: 'savings', label: safeT('ruleSavingsSave', 'Savings (Sparen)'), activeCls: 'bg-emerald-600 text-white border-emerald-600 shadow-xs' }
    ];

    const normalizedFreqKey = (() => {
        const f = String(selectedNode?.frequency || 'monthly').toLowerCase();
        if (f === 'yearly' || f === 'jährlich') return 'yearly';
        if (f === 'semi-annually' || f === 'half-yearly' || f === 'halbjährlich') return 'semi-annually';
        if (f === 'quarterly' || f === 'vierteljährlich') return 'quarterly';
        if (f === 'weekly' || f === 'wöchentlich') return 'weekly';
        if (f === 'bi-weekly' || f === 'zweiwöchentlich') return 'bi-weekly';
        return 'monthly';
    })();

    const activeFreqLabel = freqOptions.find(f => f.id === normalizedFreqKey)?.label || safeT('freqMonthly', 'Monatlich');
    const canInlineEdit = Boolean(updateTreeData && data?.budget);

    return (
        <div className="h-full bg-gray-50/60 dark:bg-slate-950 text-slate-800 dark:text-slate-100 flex flex-col overflow-hidden">
            {/* EINHEITLICHER FINBUNDLE PRO RC10 HEADER */}
            <header className="print-hide shrink-0 px-4 sm:px-6 py-3 border-b border-gray-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/95 backdrop-blur-md flex flex-wrap justify-between items-center gap-3 shadow-xs">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                    {!isTreeVisible && !(activePlatform?.preferTileHub || (typeof window !== 'undefined' && window.__finbundleActivePlatform?.preferTileHub)) && typeof setIsTreeVisible === 'function' && (
                        <button
                            type="button"
                            onClick={() => setIsTreeVisible(true)}
                            className="hidden md:flex p-2 rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:border-blue-400 hover:text-blue-600 transition-colors cursor-pointer shrink-0"
                            title={safeT('titleShowTree', 'Navigationsbaum einblenden')}
                        >
                            <Icon name="FolderOpen" size={16} />
                        </button>
                    )}
                    <div className={`w-10 h-10 rounded-xl text-white flex items-center justify-center shadow-md shrink-0 ${headerIconTileCls}`}>
                        <Icon name={isIncome ? 'TrendingUp' : (isSub ? 'RefreshCw' : 'CreditCard')} size={19} />
                    </div>
                    <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                            <h1 className="text-base sm:text-xl font-black tracking-tight text-slate-900 dark:text-white leading-none truncate max-w-[260px] sm:max-w-md">
                                {selectedNode?.name || safeT('unknown', 'Unbenannt')}
                            </h1>
                            <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${groupBadgeCls}`}>
                                {groupBadgeLabel}
                            </span>
                            {canInlineEdit && (
                                <span className="hidden sm:inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800/60">
                                    <Icon name="Check" size={10} />
                                    {safeT('labelAutoSave', 'Auto-Save')}
                                </span>
                            )}
                        </div>
                        <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5 truncate">
                            {safeT('budgetEditorSub', 'Direkte Bearbeitung & mehrjährige Cashflow-Analyse dieses Budget-Postens.')}
                        </p>
                    </div>
                </div>

                {/* Einheitliche Aktions-Buttons (FinBundle Pro RC10 Hierarchie) */}
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                        type="button"
                        onClick={() => setSelectedNode && setSelectedNode(null)}
                        className="fb-touch-btn px-3.5 py-2 rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 hover:bg-blue-600 hover:text-white text-xs font-bold flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
                    >
                        <Icon name="ChevronLeft" size={14} />
                        <span>{safeT('backToDashboard', 'Zurück zum Dashboard')}</span>
                    </button>

                    {canInlineEdit && (
                        <>
                            <button
                                type="button"
                                onClick={handleDuplicateItem}
                                className="px-3 py-1.5 rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-blue-400 hover:text-blue-600 dark:hover:text-blue-400 text-xs font-bold flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
                                title={safeT('btnDuplicate', 'Duplizieren')}
                            >
                                <Icon name="Copy" size={13} />
                                <span className="hidden sm:inline">{safeT('btnDuplicate', 'Duplizieren')}</span>
                            </button>

                            <button
                                type="button"
                                onClick={handleDeleteItem}
                                className="px-3 py-1.5 rounded-lg border border-rose-200 dark:border-rose-800/70 bg-rose-50/70 hover:bg-rose-100 dark:bg-rose-950/30 dark:hover:bg-rose-950/60 text-rose-600 dark:text-rose-400 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                                title={safeT('btnDelete', 'Löschen')}
                            >
                                <Icon name="Trash" size={13} />
                                <span className="hidden sm:inline">{safeT('btnDelete', 'Löschen')}</span>
                            </button>
                        </>
                    )}
                </div>
            </header>

            {/* MOBILE / TABLET BUDGET-BAUM-SCHNELLWECHSLER (ersetzt linke Budget-Seitenleiste im Touch-/Kachel-Modus) */}
            {(() => {
                const effPlat = activePlatform || (typeof window !== 'undefined' && window.__finbundleActivePlatform) || null;
                const showInlineBudgetNav = Boolean(effPlat?.preferTileHub || !isTreeVisible);
                if (!showInlineBudgetNav) return null;
                const allGroups = [
                    { id: 'incomeSources', label: safeT('incomeSources', 'Einnahmen'), items: data?.budget?.incomeSources || [], dot: 'bg-emerald-500' },
                    { id: 'expenses', label: safeT('expensePositions', 'Ausgaben'), items: data?.budget?.expenses || [], dot: 'bg-rose-500' },
                    { id: 'subscriptions', label: safeT('subscriptions', 'Abos'), items: data?.budget?.subscriptions || [], dot: 'bg-indigo-500' }
                ];
                return (
                    <div className="print-hide shrink-0 px-3 sm:px-6 py-2 bg-slate-50/90 dark:bg-slate-900/80 border-b border-slate-200 dark:border-slate-800 space-y-1.5">
                        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 shrink-0 mr-1">
                                {safeT('budgetSwitchPosition', 'Budget-Baum')}:
                            </span>
                            {allGroups.map(g => {
                                const isCurGrp = g.id === currentGroup;
                                return (
                                    <button
                                        key={g.id}
                                        type="button"
                                        onClick={() => {
                                            if (g.items.length > 0 && setSelectedNode) {
                                                setSelectedNode({ ...g.items[0], budgetType: g.id });
                                            } else if (setModalObj) {
                                                setModalObj({ type: 'addBudget', budgetGroup: g.id });
                                            }
                                        }}
                                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer shrink-0 transition-colors ${
                                            isCurGrp
                                                ? 'bg-blue-600 text-white shadow-xs'
                                                : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                                        }`}
                                    >
                                        <span className={`w-1.5 h-1.5 rounded-full ${isCurGrp ? 'bg-white' : g.dot}`} />
                                        <span>{g.label} ({g.items.length})</span>
                                    </button>
                                );
                            })}
                        </div>
                        {siblingItems.length > 0 && (
                            <div className="flex items-center gap-1.5 overflow-x-auto finspa-scrollbar-thin pb-1.5">
                                {siblingItems.map(it => {
                                    const isAct = it.id === selectedNode?.id;
                                    return (
                                        <button
                                            key={it.id}
                                            type="button"
                                            onClick={() => setSelectedNode && setSelectedNode({ ...it, budgetType: currentGroup })}
                                            className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold whitespace-nowrap flex items-center gap-1.5 cursor-pointer shrink-0 border transition-colors ${
                                                isAct
                                                    ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-400 dark:border-blue-600 text-blue-700 dark:text-blue-300'
                                                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-blue-300'
                                            }`}
                                        >
                                            <span className="max-w-[140px] truncate">{it.name}</span>
                                            <span className="font-mono text-[10px] tabular-nums opacity-75">{formatMoney(it._monthly)}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                );
            })()}

            {/* BODY */}
            <div className="flex-1 overflow-y-auto finspa-scrollbar p-3 sm:p-6 pb-24 sm:pb-10 space-y-5 max-w-6xl w-full mx-auto">

                {/* ZEITHORIZONT-KPI-ZEILE (4 Karten im Report-Stil) */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                    <div className={`p-4 sm:p-5 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl shadow-xs border-b-4 overflow-hidden ${isIncome ? 'border-b-emerald-500' : 'border-b-blue-500'}`}>
                        <div className="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1.5 flex items-center gap-1.5">
                            <Icon name="Calendar" size={12} className={isIncome ? 'text-emerald-500' : 'text-blue-500'} />
                            <span>{safeT('colMonthlyNorm', 'Pro Monat')}</span>
                        </div>
                        <div className={`text-lg sm:text-2xl font-black font-mono tabular-nums truncate ${isIncome ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-900 dark:text-white'}`}>
                            {isIncome ? '+' : ''}{formatMoney(normalizedMonthly)}
                        </div>
                        {shareOfIncomePct !== null && (
                            <div className="text-[11px] text-gray-400 mt-1 font-mono truncate">
                                {shareOfIncomePct.toFixed(1)}% {safeT('percentOfIncome', 'vom Einkommen')}
                            </div>
                        )}
                    </div>

                    <div className="p-4 sm:p-5 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl shadow-xs border-b-4 border-b-indigo-500 overflow-hidden">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1.5 flex items-center gap-1.5">
                            <Icon name="Activity" size={12} className="text-indigo-500" />
                            <span>{safeT('freqQuarterly', 'Pro Quartal')}</span>
                        </div>
                        <div className="text-lg sm:text-2xl font-black font-mono tabular-nums text-slate-900 dark:text-white truncate">
                            {formatMoney(quarterlyAmt)}
                        </div>
                        {shareOfOutflowsPct !== null ? (
                            <div className="text-[11px] text-gray-400 mt-1 font-mono truncate">
                                {shareOfOutflowsPct.toFixed(1)}% {safeT('percentOfOutflows', 'aller Abflüsse')}
                            </div>
                        ) : (
                            <div className="text-[11px] text-gray-400 mt-1 font-mono truncate">
                                ×3 {safeT('budgetShortMonth', 'Mt.')}
                            </div>
                        )}
                    </div>

                    <div className="p-4 sm:p-5 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl shadow-xs border-b-4 border-b-emerald-500 overflow-hidden">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1.5 flex items-center gap-1.5">
                            <Icon name="BarChart2" size={12} className="text-emerald-500" />
                            <span>{safeT('colAnnualNorm', 'Pro Jahr (12M)')}</span>
                        </div>
                        <div className="text-lg sm:text-2xl font-black font-mono tabular-nums text-slate-900 dark:text-white truncate">
                            {formatMoney(yearlyAmt)}
                        </div>
                        <div className="text-[11px] text-gray-400 mt-1 truncate">
                            {safeT('labelEnteredAmount', 'Erfasst')}: {formatMoney(selectedNode?.amount || 0)} ({activeFreqLabel})
                        </div>
                    </div>

                    <div className="p-4 sm:p-5 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl shadow-xs border-b-4 border-b-amber-500 overflow-hidden">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1.5 flex items-center gap-1.5">
                            <Icon name="Target" size={12} className="text-amber-500" />
                            <span>{isIncome ? safeT('label5YearTotal', '5-Jahres-Summe') : safeT('label5YearImpact', '5-Jahres-Effekt')}</span>
                        </div>
                        <div className="text-lg sm:text-2xl font-black font-mono tabular-nums text-amber-600 dark:text-amber-400 truncate">
                            {formatMoney(fiveYearAmt)}
                        </div>
                        {!isIncome && fiveYearInvested6Pct > 0 ? (
                            <div className="text-[10px] text-gray-400 mt-1 font-mono truncate" title={safeT('tooltipOpportunity6Pct', 'Endwert nach 5 Jahren bei 6% p.a. Rendite')}>
                                @6% p.a.: {formatMoney(fiveYearInvested6Pct)}
                            </div>
                        ) : (
                            <div className="text-[10px] text-gray-400 mt-1 font-mono truncate">
                                10J: {formatMoney(tenYearAmt)}
                            </div>
                        )}
                    </div>
                </div>

                {/* 2-SPALTEN-ARBEITSBEREICH (TABLET & DESKTOP) */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start pb-8">

                    {/* LINKS (7/12): DIREKTE INLINE-BEARBEITUNG */}
                    <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl p-4 sm:p-6 shadow-xs space-y-5">
                        <div className="flex items-center justify-between gap-2 border-b border-gray-100 dark:border-slate-800 pb-3">
                            <h3 className="font-black text-xs uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-2">
                                <Icon name="Edit3" size={14} className="text-blue-600 dark:text-blue-400" />
                                <span>{safeT('titleBudgetDetailsEdit', 'Details & Parameter bearbeiten')}</span>
                            </h3>
                            <span className="text-[10px] font-mono text-gray-400">
                                {baseCurrency}
                            </span>
                        </div>

                        {/* Bezeichnung & Betrag */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-[10px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1.5">
                                    {safeT('budgetName', 'Bezeichnung')}
                                </label>
                                <input
                                    type="text"
                                    disabled={!canInlineEdit}
                                    value={selectedNode?.name || ''}
                                    onChange={e => handleInlineUpdate('name', e.target.value)}
                                    className="w-full p-2.5 px-3 border border-gray-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-semibold text-sm outline-none focus:ring-2 focus:ring-blue-500 transition-shadow"
                                />
                            </div>

                            <div>
                                <label className="block text-[10px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1.5">
                                    {safeT('budgetAmount', 'Betrag')} ({baseCurrency})
                                </label>
                                <input
                                    type="number"
                                    inputMode="decimal"
                                    step="any"
                                    disabled={!canInlineEdit}
                                    value={selectedNode?.amount ?? ''}
                                    onChange={e => handleInlineUpdate('amount', e.target.value === '' ? '' : Number(e.target.value))}
                                    className="fb-touch-field w-full p-2.5 px-3 border border-gray-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono font-bold text-sm outline-none focus:ring-2 focus:ring-blue-500 tabular-nums transition-shadow"
                                />
                            </div>
                        </div>

                        {/* Budget-Gruppe (Einnahme / Ausgabe / Abo) */}
                        <div>
                            <label className="block text-[10px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-2">
                                {safeT('budgetGroupLabel', 'Budget-Gruppe')}
                            </label>
                            <div className="grid grid-cols-3 gap-2">
                                {groupOptions.map(grp => {
                                    const active = currentGroup === grp.id;
                                    return (
                                        <button
                                            key={grp.id}
                                            type="button"
                                            disabled={!canInlineEdit}
                                            onClick={() => handleMoveGroup(grp.id)}
                                            className={`py-2 px-3 rounded-lg text-xs font-bold border transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
                                                active
                                                    ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                                                    : 'bg-gray-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-gray-200 dark:border-slate-700 hover:border-blue-400 hover:text-blue-600'
                                            }`}
                                        >
                                            <Icon name={grp.icon} size={13} />
                                            <span className="truncate">{grp.label}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Frequenz-Auswahl als einheitliche FinBundle Pro Pills */}
                        <div>
                            <label className="block text-[10px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-2">
                                {safeT('budgetFreq', 'Frequenz')}
                            </label>
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                                {freqOptions.map(opt => (
                                    <button
                                        key={opt.id}
                                        type="button"
                                        disabled={!canInlineEdit}
                                        onClick={() => handleInlineUpdate('frequency', opt.id)}
                                        className={`py-2 px-3 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                                            normalizedFreqKey === opt.id
                                                ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                                                : 'bg-gray-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-gray-200 dark:border-slate-700 hover:border-blue-400 hover:text-blue-600'
                                        }`}
                                    >
                                        {opt.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* 50/30/20 Kategorie & Kündigungsfrist (nur für Ausgaben & Abos) */}
                        {!isIncome && (
                            <div className="space-y-4 pt-3 border-t border-gray-100 dark:border-slate-800">
                                <div>
                                    <label className="block text-[10px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-2">
                                        {safeT('budgetRuleCat', '50/30/20 Kategorie')}
                                    </label>
                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                        {ruleOptions.map(opt => {
                                            const active = (selectedNode?.ruleCategory || 'needs') === opt.id;
                                            return (
                                                <button
                                                    key={opt.id}
                                                    type="button"
                                                    disabled={!canInlineEdit}
                                                    onClick={() => handleInlineUpdate('ruleCategory', opt.id)}
                                                    className={`py-2 px-3 rounded-lg text-xs font-bold border transition-colors cursor-pointer truncate ${
                                                        active
                                                            ? opt.activeCls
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
                                    <label className="block text-[10px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1.5">
                                        {safeT('budgetNotice', 'Kündigungsfrist (Optional)')}
                                    </label>
                                    <input
                                        type="text"
                                        disabled={!canInlineEdit}
                                        value={selectedNode?.noticePeriod || ''}
                                        onChange={e => handleInlineUpdate('noticePeriod', e.target.value)}
                                        placeholder={safeT('placeholderNoticeExample', 'z.B. 3 Monate auf Ende Quartal')}
                                        className="w-full p-2.5 px-3 border border-gray-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm outline-none focus:ring-2 focus:ring-blue-500 transition-shadow"
                                    />
                                </div>
                            </div>
                        )}

                        {/* Optionale Notiz */}
                        <div className="pt-2 border-t border-gray-100 dark:border-slate-800">
                            <label className="block text-[10px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1.5">
                                {safeT('labelNotesOptional', 'Notiz / Vertragshinweis (Optional)')}
                            </label>
                            <input
                                type="text"
                                disabled={!canInlineEdit}
                                value={selectedNode?.note || ''}
                                onChange={e => handleInlineUpdate('note', e.target.value)}
                                placeholder={safeT('placeholderBudgetNote', 'z.B. Vertragsnummer, Zahlungsdatum oder Sparziel...')}
                                className="w-full p-2.5 px-3 border border-gray-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm outline-none focus:ring-2 focus:ring-blue-500 transition-shadow"
                            />
                        </div>
                    </div>

                    {/* RECHTS (5/12): BUDGET-KONTEXT, PROJEKTION & SCHNELLWECHSEL */}
                    <div className="lg:col-span-5 space-y-5">

                        {/* Karte A: Anteil & Kontext im Gesamtbudget */}
                        <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs space-y-4">
                            <h3 className="font-black text-xs uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-2 border-b border-gray-100 dark:border-slate-800 pb-3">
                                <Icon name="PieChart" size={14} className="text-blue-600 dark:text-blue-400" />
                                <span>{safeT('budgetContextTitle', 'Budget-Anteil & Projektion')}</span>
                            </h3>

                            <div className="space-y-3 text-xs">
                                {shareOfIncomePct !== null && (
                                    <div>
                                        <div className="flex justify-between font-semibold mb-1">
                                            <span className="text-gray-500 dark:text-gray-400">{safeT('percentOfIncome', 'vom Einkommen')}</span>
                                            <span className="font-mono font-bold text-slate-800 dark:text-slate-100">{shareOfIncomePct.toFixed(1)}%</span>
                                        </div>
                                        <div className="w-full h-2 bg-gray-100 dark:bg-slate-800 rounded-full overflow-hidden">
                                            <div
                                                className={`h-full rounded-full transition-all duration-300 ${isIncome ? 'bg-emerald-500' : 'bg-blue-600'}`}
                                                style={{ width: `${Math.min(100, shareOfIncomePct)}%` }}
                                            />
                                        </div>
                                    </div>
                                )}

                                {shareOfOutflowsPct !== null && (
                                    <div>
                                        <div className="flex justify-between font-semibold mb-1">
                                            <span className="text-gray-500 dark:text-gray-400">{safeT('percentOfOutflows', 'aller Abflüsse')}</span>
                                            <span className="font-mono font-bold text-slate-800 dark:text-slate-100">{shareOfOutflowsPct.toFixed(1)}%</span>
                                        </div>
                                        <div className="w-full h-2 bg-gray-100 dark:bg-slate-800 rounded-full overflow-hidden">
                                            <div
                                                className="h-full rounded-full bg-indigo-500 transition-all duration-300"
                                                style={{ width: `${Math.min(100, shareOfOutflowsPct)}%` }}
                                            />
                                        </div>
                                    </div>
                                )}

                                {shareOfGroupPct !== null && (
                                    <div>
                                        <div className="flex justify-between font-semibold mb-1">
                                            <span className="text-gray-500 dark:text-gray-400">{groupBadgeLabel} ({siblingItems.length})</span>
                                            <span className="font-mono font-bold text-slate-800 dark:text-slate-100">{shareOfGroupPct.toFixed(1)}%</span>
                                        </div>
                                        <div className="w-full h-2 bg-gray-100 dark:bg-slate-800 rounded-full overflow-hidden">
                                            <div
                                                className={`h-full rounded-full transition-all duration-300 ${isIncome ? 'bg-emerald-500' : (isSub ? 'bg-indigo-500' : 'bg-sky-500')}`}
                                                style={{ width: `${Math.min(100, shareOfGroupPct)}%` }}
                                            />
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* Kompakte Projektionstabelle (einheitliche Typografie + Tabellenziffern) */}
                            <div className="rounded-xl bg-gray-50 dark:bg-slate-950/60 border border-gray-200/80 dark:border-slate-800 p-3.5 space-y-2 text-xs">
                                <div className="flex justify-between gap-2 text-gray-500 dark:text-gray-400">
                                    <span>{safeT('colMonthlyNorm', 'Pro Monat')}</span>
                                    <span className="font-mono font-bold tabular-nums text-slate-800 dark:text-slate-100">{formatMoney(normalizedMonthly)}</span>
                                </div>
                                <div className="flex justify-between gap-2 text-gray-500 dark:text-gray-400">
                                    <span>{safeT('colAnnualNorm', 'Pro Jahr (12M)')}</span>
                                    <span className="font-mono font-bold tabular-nums text-slate-800 dark:text-slate-100">{formatMoney(yearlyAmt)}</span>
                                </div>
                                <div className="flex justify-between gap-2 text-gray-500 dark:text-gray-400">
                                    <span>{isIncome ? safeT('label5YearTotal', '5-Jahres-Summe') : safeT('label5YearImpact', '5-Jahres-Effekt')}</span>
                                    <span className="font-mono font-bold tabular-nums text-slate-800 dark:text-slate-100">{formatMoney(fiveYearAmt)}</span>
                                </div>
                                <div className="flex justify-between gap-2 text-gray-500 dark:text-gray-400 pt-2 border-t border-gray-200 dark:border-slate-800">
                                    <span className="font-bold text-slate-700 dark:text-slate-200">{isIncome ? safeT('label10YearTotal', '10-Jahres-Summe') : safeT('label10YearImpact', '10-Jahres-Effekt')}</span>
                                    <span className="font-mono font-extrabold tabular-nums text-blue-600 dark:text-blue-400">{formatMoney(tenYearAmt)}</span>
                                </div>
                                {!isIncome && tenYearInvested6Pct > 0 && (
                                    <div className="flex justify-between gap-2 text-[11px] text-amber-700 dark:text-amber-400">
                                        <span>10J @ 6% p.a.</span>
                                        <span className="font-mono font-bold tabular-nums">{formatMoney(tenYearInvested6Pct)}</span>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Karte B: Schnellwechsel zwischen Posten derselben Gruppe */}
                        {siblingItems.length > 1 && (
                            <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs space-y-3">
                                <div className="flex items-center justify-between border-b border-gray-100 dark:border-slate-800 pb-2.5">
                                    <h3 className="font-black text-xs uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-2">
                                        <Icon name="List" size={14} className="text-blue-600 dark:text-blue-400" />
                                        <span>{safeT('budgetSiblingsTitle', 'Weitere Posten')} ({siblingItems.length})</span>
                                    </h3>
                                    {setModalObj && (
                                        <button
                                            type="button"
                                            onClick={() => setModalObj({ type: 'addBudget', budgetGroup: currentGroup })}
                                            className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[10px] font-bold flex items-center gap-1 shadow-xs transition-colors cursor-pointer"
                                        >
                                            <Icon name="Plus" size={11} />
                                            <span>{groupBadgeLabel}</span>
                                        </button>
                                    )}
                                </div>

                                <div className="space-y-1 max-h-60 overflow-y-auto finspa-scrollbar pr-1">
                                    {siblingItems.map(item => {
                                        const isCurrent = item.id === selectedNode?.id;
                                        return (
                                            <button
                                                key={item.id}
                                                type="button"
                                                onClick={() => setSelectedNode && setSelectedNode({ ...item, budgetType: currentGroup })}
                                                className={`w-full text-left px-3 py-2 rounded-lg border text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                                                    isCurrent
                                                        ? 'bg-blue-50 dark:bg-blue-950/40 border-blue-300 dark:border-blue-700 text-blue-700 dark:text-blue-300 font-bold'
                                                        : 'bg-gray-50/70 dark:bg-slate-800/40 border-transparent hover:border-gray-200 dark:hover:border-slate-700 text-slate-700 dark:text-slate-300'
                                                }`}
                                            >
                                                <span className="truncate">{item.name}</span>
                                                <span className="font-mono text-[11px] font-bold shrink-0 tabular-nums">
                                                    {formatMoney(item._monthly)}
                                                </span>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

module.exports = BudgetEditor;
