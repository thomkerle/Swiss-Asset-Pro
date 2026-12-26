const React = require('react');
const Icon = require('./Icons.jsx');

const SettingsModal = ({ data, updateTreeData, setModalObj, showToast, defaultBookingCategories, t }) => {
    const { useState } = React;
    const [activeTab, setActiveTab] = useState('user');

    const safeT = (key, fallback) => (t && t(key) && t(key) !== key ? t(key) : fallback);
    
    const [localSettings, setLocalSettings] = useState(() => {
        const initial = JSON.parse(JSON.stringify(data.settings || {}));
        
        if (!initial.userName) initial.userName = '';
        if (!initial.pdfCompanyName) initial.pdfCompanyName = 'FINBUNDLE PRO';
        if (!initial.pdfSubtitle) initial.pdfSubtitle = 'ENTERPRISE ASSET MANAGEMENT & REPORTING';
        if (!initial.saveMethod) initial.saveMethod = 'plaintext';
        if (!initial.employmentStatus) initial.employmentStatus = 'employed';
        if (initial.annualNetIncome === undefined) initial.annualNetIncome = '';
        if (initial.pillar3aMaxLimit === undefined) initial.pillar3aMaxLimit = '';
        if (!initial.reportStartMode) initial.reportStartMode = 'prev_year_start';
        if (initial.reportStartDate === undefined) initial.reportStartDate = '';

        if (!initial.bookingCategories) initial.bookingCategories = defaultBookingCategories;
        
        if (initial.aiEnabled === undefined) initial.aiEnabled = true;
        if (initial.tradingAgentEnabled === undefined) initial.tradingAgentEnabled = false;
        if (!initial.tradingAgentDefaults) {
            initial.tradingAgentDefaults = {
                mandate: 'optimize',
                riskProfile: 'balanced',
                maxFeeDragPct: 1.25,
                estvGuard: true
            };
        }
        
        if (!initial.aiApiKeys) {
            initial.aiApiKeys = {
                openai: '',
                anthropic: '',
                gemini: ''
            };
        }

        if (!initial.finApiKeys) {
            initial.finApiKeys = {
                alphavantage: '',
                eodhd: '',
                logodev: ''
            };
        } else if (initial.finApiKeys.logodev === undefined) {
            initial.finApiKeys.logodev = '';
        }
        if (initial.showAssetLogos === undefined) initial.showAssetLogos = true;

        if (!initial.aiModels) {
            initial.aiModels = [
                { id: 'qwen2.5-coder:14b', name: 'Qwen 2.5 Coder (14B)' },
                { id: 'llama3:latest', name: 'Llama 3 (8B)' }
            ];
        }

        if (!initial.assetClasses) {
            initial.assetClasses = [];
        }
        
        const systemClasses = [
            { id: 'cash', name: safeT('acCash', 'Bargeld / Konto'), description: safeT('descCash', 'Liquide Mittel und Girokonten') },
            { id: 'credit_card', name: safeT('acCreditCard', 'Kreditkarte'), description: safeT('descCreditCardLimit', 'Kartenausgaben werden als Verbindlichkeit gebucht und reduzieren das verfügbare Kartenlimit.') },
            { id: 'fund', name: safeT('acFund', 'Fonds / ETF'), description: safeT('descFund', 'Investmentfonds und passive ETFs') },
            { id: 'stock', name: safeT('acStock', 'Aktien'), description: safeT('descStock', 'Direktinvestitionen in Einzelaktien') },
            { id: 'crypto', name: safeT('acCrypto', 'Krypto'), description: safeT('descCrypto', 'Kryptowährungen wie BTC, ETH') },
            { id: 'realestate', name: safeT('acRealEstate', 'Immobilien'), description: safeT('descRealEstate', 'Liegenschaften, Haus, Wohnung') },
            { id: 'mortgage', name: safeT('acMortgage', 'Hypothek'), description: safeT('descMortgage', 'Hypothekarische Belastungen') },
            { id: 'pension_cash', name: safeT('acPensionCash', 'Pensionskasse'), description: safeT('descPensionCash', 'Berufliche Vorsorge (2. Säule) / Pensionsguthaben') },
            { id: 'pension_3a_cash', name: safeT('acPension3aCash', '3a Vorsorgekonto'), description: safeT('descPension3aCash', 'Säule 3a Sparkonto (Vorsorgeguthaben Cash)') },
            { id: 'pension_3a_fund', name: safeT('acPension3aFund', '3a Vorsorgefonds'), description: safeT('descPension3aFund', 'Säule 3a Wertschriftenlösung (Vorsorgeguthaben Fonds)') },
            { id: 'managed_fund', name: safeT('acManagedFund', 'Verwaltetes Vermögen'), description: safeT('descManagedFund', 'Robo-Advisor oder Fonds ohne Einzelkurse (z.B. TrueWealth)') },
            { id: 'pension_3a_managed', name: safeT('acPension3aManaged', '3a Verwaltetes Vermögen'), description: safeT('descPension3aManaged', 'Säule 3a Fondslösung über Gesamtwert (z.B. Viac, frankly)') }
        ];

        systemClasses.forEach(sysClass => {
            if (!initial.assetClasses.find(c => c.id === sysClass.id)) {
                initial.assetClasses.push(sysClass);
            }
        });
        
        return initial;
    });
    
    const categoriesKeys = Object.keys(localSettings.bookingCategories || {});
    const [selectedCatType, setSelectedCatType] = useState(categoriesKeys[0] || 'Einzahlung');
    const [newCatName, setNewCatName] = useState('');

    const [newAiModelId, setNewAiModelId] = useState('');
    const [newAiModelName, setNewAiModelName] = useState('');

    const [newAssetName, setNewAssetName] = useState('');
    const [newAssetDesc, setNewAssetDesc] = useState('');

    const addCategory = () => {
        if(!newCatName.trim()) return;
        const updatedCats = JSON.parse(JSON.stringify(localSettings.bookingCategories || {}));
        if(!updatedCats[selectedCatType]) updatedCats[selectedCatType] = [];
        if(!updatedCats[selectedCatType].includes(newCatName.trim())) {
            updatedCats[selectedCatType].push(newCatName.trim());
        }
        setLocalSettings({...localSettings, bookingCategories: updatedCats}); 
        setNewCatName('');
    };

    const handleSaveSettings = () => { 
        let finalSettings = JSON.parse(JSON.stringify(localSettings));

        if (newCatName.trim()) {
            if (!finalSettings.bookingCategories[selectedCatType]) finalSettings.bookingCategories[selectedCatType] = [];
            if (!finalSettings.bookingCategories[selectedCatType].includes(newCatName.trim())) {
                finalSettings.bookingCategories[selectedCatType].push(newCatName.trim());
            }
        }

        if (newAiModelId.trim()) {
            finalSettings.aiModels = [...finalSettings.aiModels, { 
                id: newAiModelId.trim(), 
                name: newAiModelName.trim() || newAiModelId.trim() 
            }];
        }

        if (newAssetName.trim()) {
            const generatedId = newAssetName.trim().toLowerCase().replace(/[^a-z0-9]/g, '_');
            if (!finalSettings.assetClasses.find(a => a.id === generatedId)) {
                finalSettings.assetClasses = [...finalSettings.assetClasses, {
                    id: generatedId,
                    name: newAssetName.trim(),
                    description: newAssetDesc.trim()
                }];
            }
        }

        updateTreeData({ settings: finalSettings }); 
        setModalObj(null); 
        showToast(safeT('msgSettingsSaved', 'Einstellungen erfolgreich gespeichert.'), "success"); 
    };
    
    const removeCategory = (cat) => {
        const updatedCats = {...localSettings.bookingCategories};
        updatedCats[selectedCatType] = updatedCats[selectedCatType].filter(c => c !== cat);
        setLocalSettings({...localSettings, bookingCategories: updatedCats});
    };

    const addAiModel = () => {
        if (!newAiModelId.trim()) return;
        const newModels = [...localSettings.aiModels, { 
            id: newAiModelId.trim(), 
            name: newAiModelName.trim() || newAiModelId.trim() 
        }];
        setLocalSettings({ ...localSettings, aiModels: newModels });
        setNewAiModelId('');
        setNewAiModelName('');
    };

    const removeAiModel = (idToRemove) => {
        const newModels = localSettings.aiModels.filter(m => m.id !== idToRemove);
        setLocalSettings({ ...localSettings, aiModels: newModels });
    };

    const updateAssetDesc = (id, newDesc) => {
        const updatedClasses = localSettings.assetClasses.map(a => 
            a.id === id ? { ...a, description: newDesc } : a
        );
        setLocalSettings({ ...localSettings, assetClasses: updatedClasses });
    };

    const addAssetClass = () => {
        if (!newAssetName.trim()) return;
        const generatedId = newAssetName.trim().toLowerCase().replace(/[^a-z0-9]/g, '_');
        
        if (localSettings.assetClasses.find(a => a.id === generatedId)) {
            showToast(safeT('msgAssetExists', 'Asset-Klasse existiert bereits'), 'error');
            return;
        }

        const newClasses = [...localSettings.assetClasses, {
            id: generatedId,
            name: newAssetName.trim(),
            description: newAssetDesc.trim()
        }];
        setLocalSettings({ ...localSettings, assetClasses: newClasses });
        setNewAssetName('');
        setNewAssetDesc('');
    };

    const updateApiKey = (provider, value) => {
        setLocalSettings({
            ...localSettings,
            aiApiKeys: {
                ...localSettings.aiApiKeys,
                [provider]: value
            }
        });
    };

    const updateFinApiKey = (provider, value) => {
        setLocalSettings({
            ...localSettings,
            finApiKeys: {
                ...localSettings.finApiKeys,
                [provider]: value
            }
        });
    };

    const getTranslatedAsset = (asset) => {
        const titleMap = {
            'cash': 'acCash', 'credit_card': 'acCreditCard', 'fund': 'acFund', 'stock': 'acStock', 'crypto': 'acCrypto',
            'realestate': 'acRealEstate', 'mortgage': 'acMortgage', 
            'pension_cash': 'acPensionCash', 'pension_3a_cash': 'acPension3aCash', 'pension_3a_fund': 'acPension3aFund',
            'managed_fund': 'acManagedFund', 'pension_3a_managed': 'acPension3aManaged'
        };
        return titleMap[asset.id] ? safeT(titleMap[asset.id], asset.name) : asset.name;
    };

    const TabButton = ({ id, label }) => (
        <button 
            className={`pb-3 font-bold text-sm transition-colors whitespace-nowrap ${activeTab === id ? 'border-b-2 border-blue-500 text-blue-600 dark:text-blue-400' : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'}`} 
            onClick={() => setActiveTab(id)}
        >
            {label}
        </button>
    );

    return (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-[100] p-4">
            <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-3xl border border-gray-200 dark:border-slate-700 overflow-hidden flex flex-col h-[650px] max-h-[90vh]">
                <div className="flex justify-between items-center p-4 border-b border-gray-200 dark:border-slate-800 bg-gray-50 dark:bg-slate-800/50 shrink-0">
                    <h3 className="font-bold text-lg flex items-center gap-2"><Icon name="Settings" /> {safeT('fileSettings', 'Einstellungen')}</h3>
                    <button onClick={() => setModalObj(null)} className="text-gray-400 hover:text-gray-600 dark:hover:text-white"><Icon name="X" size={20}/></button>
                </div>
                <div className="flex border-b border-gray-200 dark:border-slate-700 px-4 pt-2 gap-6 bg-white dark:bg-slate-900 shrink-0 overflow-x-auto custom-scrollbar">
                    <TabButton id="user" label={safeT('tabUser', 'Benutzer & PDF')} />
                    <TabButton id="categories" label={safeT('tabCategories', 'Kategorien')} />
                    <TabButton id="assets" label={safeT('tabAssets', 'Asset-Klassen')} />
                    <TabButton id="ai" label={safeT('tabAI', 'KI-Assistent')} />
                    <TabButton id="general" label={safeT('tabGeneral', 'Allgemein & Sicherheit')} />
                </div>
                <div className="p-6 flex-1 overflow-y-auto custom-scrollbar">
                    
                    {activeTab === 'user' && (
                        <div className="space-y-6">
                            <div className="bg-blue-50 dark:bg-blue-900/20 text-blue-800 dark:text-blue-300 p-3 rounded text-sm mb-4">
                                {safeT('settingsUserDesc', 'Hinterlege hier deinen Namen und passe die Kopfzeilen für das Deckblatt der PDF-Reports an.')}
                            </div>
                            
                            <div>
                                <label className="block font-bold mb-2 text-sm text-gray-700 dark:text-gray-300">{safeT('labelOwnerName', 'Name des Inhabers')}</label>
                                <input 
                                    type="text" 
                                    className="w-full max-w-sm p-3 border border-gray-300 dark:border-slate-600 rounded-xl bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-blue-500"
                                    value={localSettings.userName}
                                    placeholder={safeT('placeholderOwnerName', 'z.B. Max Mustermann')}
                                    onChange={e => setLocalSettings({...localSettings, userName: e.target.value})}
                                />
                            </div>

                            <div className="pt-4 border-t border-gray-200 dark:border-slate-700">
                                <label className="block font-bold mb-2 text-sm text-gray-700 dark:text-gray-300">{safeT('labelPdfTitle', 'PDF-Titel (Deckblatt)')}</label>
                                <input 
                                    type="text" 
                                    className="w-full max-w-sm p-3 border border-gray-300 dark:border-slate-600 rounded-xl bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-blue-500"
                                    value={localSettings.pdfCompanyName}
                                    placeholder={safeT('placeholderPdfTitle', 'z.B. MEIN PORTFOLIO')}
                                    onChange={e => setLocalSettings({...localSettings, pdfCompanyName: e.target.value})}
                                />
                            </div>

                            <div>
                                <label className="block font-bold mb-2 text-sm text-gray-700 dark:text-gray-300">{safeT('labelPdfSubtitle', 'PDF-Untertitel (Deckblatt)')}</label>
                                <input 
                                    type="text" 
                                    className="w-full max-w-sm p-3 border border-gray-300 dark:border-slate-600 rounded-xl bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-blue-500"
                                    value={localSettings.pdfSubtitle}
                                    placeholder={safeT('placeholderPdfSubtitle', 'z.B. VERMÖGENSÜBERSICHT 2027')}
                                    onChange={e => setLocalSettings({...localSettings, pdfSubtitle: e.target.value})}
                                />
                            </div>

                            {/* Vorsorge & Säule 3a Erwerbsstatus (2027-fähig) */}
                            <div className="pt-5 border-t border-gray-200 dark:border-slate-700 space-y-4">
                                <div>
                                    <h4 className="font-bold text-sm text-slate-800 dark:text-slate-100 flex items-center gap-2">
                                        <Icon name="Shield" size={15} className="text-emerald-500" />
                                        {safeT('settingsPillar3aTitle', 'Vorsorge & Säule 3a (Erwerbsstatus)')}
                                    </h4>
                                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                                        {safeT('settingsPillar3aDesc', 'Bestimmt automatisch den gesetzlichen Schweizer Säule-3a-Maximalbetrag im Vorsorge- und Steuer-Report (inkl. Erhöhung ab 2027).')}
                                    </p>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-xl">
                                    <button
                                        type="button"
                                        onClick={() => setLocalSettings({...localSettings, employmentStatus: 'employed'})}
                                        className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                                            (localSettings.employmentStatus || 'employed') === 'employed'
                                                ? 'bg-blue-50 dark:bg-blue-950/40 border-blue-500 ring-1 ring-blue-500'
                                                : 'bg-white dark:bg-slate-800 border-gray-200 dark:border-slate-700 hover:border-blue-300'
                                        }`}
                                    >
                                        <div className="font-bold text-xs text-slate-900 dark:text-white flex items-center justify-between">
                                            <span>{safeT('labelEmployedWithPk', 'Angestellt (mit Pensionskasse)')}</span>
                                            {(localSettings.employmentStatus || 'employed') === 'employed' && <Icon name="CheckCircle" size={14} className="text-blue-600" />}
                                        </div>
                                        <div className="text-[11px] text-gray-500 dark:text-gray-400 mt-1 font-mono">
                                            2026: CHF 7'258 • 2027: CHF 7'373
                                        </div>
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => setLocalSettings({...localSettings, employmentStatus: 'self_employed'})}
                                        className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                                            localSettings.employmentStatus === 'self_employed'
                                                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 ring-1 ring-emerald-500'
                                                : 'bg-white dark:bg-slate-800 border-gray-200 dark:border-slate-700 hover:border-emerald-300'
                                        }`}
                                    >
                                        <div className="font-bold text-xs text-slate-900 dark:text-white flex items-center justify-between">
                                            <span>{safeT('labelSelfEmployedNoPk', 'Selbstständig (ohne Pensionskasse)')}</span>
                                            {localSettings.employmentStatus === 'self_employed' && <Icon name="CheckCircle" size={14} className="text-emerald-600" />}
                                        </div>
                                        <div className="text-[11px] text-gray-500 dark:text-gray-400 mt-1 font-mono">
                                            20% Eink. • max. 2026: 36'288 / 2027: 36'864
                                        </div>
                                    </button>
                                </div>

                                {localSettings.employmentStatus === 'self_employed' && (
                                    <div className="max-w-sm">
                                        <label className="block font-bold mb-1.5 text-xs text-gray-700 dark:text-gray-300">
                                            {safeT('labelAnnualNetIncome', 'Netto-Erwerbseinkommen p.a. (optional, für 20%-Grenze)')}
                                        </label>
                                        <input
                                            type="number"
                                            min="0"
                                            step="1000"
                                            className="w-full p-2.5 border border-gray-300 dark:border-slate-600 rounded-xl bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-emerald-500 font-mono text-sm"
                                            value={localSettings.annualNetIncome ?? ''}
                                            placeholder={safeT('placeholderNetIncome3a', 'z.B. 120000 (leer = gesetzl. Maximum)')}
                                            onChange={e => setLocalSettings({...localSettings, annualNetIncome: e.target.value === '' ? '' : Number(e.target.value)})}
                                        />
                                        {Number(localSettings.annualNetIncome) > 0 && (
                                            <p className="text-[11px] text-emerald-600 dark:text-emerald-400 mt-1 font-mono font-semibold">
                                                20%: CHF {Math.round(Number(localSettings.annualNetIncome) * 0.2).toLocaleString('de-CH')} → 2027 Max: CHF {Math.min(Math.round(Number(localSettings.annualNetIncome) * 0.2), 36864).toLocaleString('de-CH')}
                                            </p>
                                        )}
                                    </div>
                                )}

                                <div className="max-w-sm">
                                    <label className="block font-bold mb-1.5 text-xs text-gray-700 dark:text-gray-300">
                                        {safeT('labelCustom3aOverride', 'Manuelles 3a-Jahreslimit (optional, überschreibt BSV-Tabelle)')}
                                    </label>
                                    <input
                                        type="number"
                                        min="0"
                                        step="100"
                                        className="w-full p-2.5 border border-gray-300 dark:border-slate-600 rounded-xl bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-blue-500 font-mono text-sm"
                                        value={localSettings.pillar3aMaxLimit ?? ''}
                                        placeholder={safeT('placeholderAutoBsvLimit', 'Leer lassen für automatische BSV-Jahrestabelle')}
                                        onChange={e => setLocalSettings({...localSettings, pillar3aMaxLimit: e.target.value === '' ? '' : Number(e.target.value)})}
                                    />
                                </div>
                            </div>
                        </div>
                    )}

                    {activeTab === 'categories' && (
                        <div className="space-y-4 h-full flex flex-col">
                            <div className="bg-blue-50 dark:bg-blue-900/20 text-blue-800 dark:text-blue-300 p-3 rounded text-sm mb-4 shrink-0">
                                {safeT('settingsCatDesc', 'Definiere hier eigene Unterkategorien für deine Buchungen.')}
                            </div>
                            <div className="flex flex-col md:flex-row gap-6 flex-1 min-h-0">
                                <div className="w-full md:w-1/3 overflow-y-auto pr-2 custom-scrollbar">
                                    <label className="block font-bold mb-3 text-xs text-gray-400 uppercase tracking-wider">{safeT('labelTransTypeSetting', 'Buchungstyp')}</label>
                                    <div className="space-y-1">
                                        {categoriesKeys.map(type => (
                                            <div key={type} onClick={()=>setSelectedCatType(type)} className={`p-2.5 rounded cursor-pointer text-sm font-medium transition-colors ${selectedCatType===type ? 'bg-blue-600 text-white shadow-md' : 'bg-gray-100 dark:bg-slate-800 hover:bg-gray-200 dark:hover:bg-slate-700'}`}>
                                                {safeT(type, type)}
                                            </div>
                                        ))}
                                    </div>
                                </div>
                                <div className="w-full md:w-2/3 md:border-l border-gray-200 dark:border-slate-700 md:pl-6 overflow-y-auto custom-scrollbar">
                                    <label className="block font-bold mb-3 text-xs text-gray-400 uppercase tracking-wider">{safeT('labelSubCategories', 'Unterkategorien')}</label>
                                    <div className="flex flex-wrap gap-2 mb-6">
                                        {(localSettings.bookingCategories[selectedCatType]||[]).map(cat => (
                                            <span key={cat} className="bg-gray-100 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 px-3 py-1.5 rounded-full text-sm flex items-center gap-2 font-medium">
                                                {safeT(cat, cat)} 
                                                <Icon name="X" size={10} className="cursor-pointer text-red-500 hover:text-red-700 opacity-60 hover:opacity-100 transition-opacity" onClick={()=>removeCategory(cat)}/>
                                            </span>
                                        ))}
                                    </div>
                                    <label className="block font-bold mb-2 text-xs text-gray-400 uppercase tracking-wider">{safeT('labelNewCategory', 'Neue Kategorie')}</label>
                                    <div className="flex gap-2">
                                        <input type="text" value={newCatName} onChange={e=>setNewCatName(e.target.value)} placeholder={safeT('placeholderCatName', 'Name...')} className="flex-1 p-2.5 border border-gray-300 dark:border-slate-600 rounded-lg dark:bg-slate-800 text-sm outline-none focus:ring-2 focus:ring-blue-500 transition-shadow" onKeyDown={e=>e.key==='Enter' && addCategory()}/>
                                        <button onClick={addCategory} className="bg-gray-800 dark:bg-slate-700 text-white px-4 py-2.5 rounded-lg font-bold text-sm hover:bg-gray-700 dark:hover:bg-slate-600 transition-colors shadow-sm shrink-0">{safeT('btnAdd', 'Hinzufügen')}</button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {activeTab === 'assets' && (
                        <div className="space-y-6 flex flex-col h-full">
                            <div className="bg-blue-50 dark:bg-blue-900/20 text-blue-800 dark:text-blue-300 p-3 rounded-lg text-sm shrink-0">
                                {safeT('settingsAssetDesc', 'Definiere Asset-Klassen und beschreibe sie detailliert, um deine Vermögenswerte besser zu strukturieren.')}
                            </div>
                            
                            <div className="space-y-3 flex-1 overflow-y-auto pr-2 custom-scrollbar min-h-0">
                                {localSettings.assetClasses.map(asset => {
                                    const systemDescMap = {
                                        'cash': 'descCash', 'credit_card': 'descCreditCardLimit', 'fund': 'descFund', 'stock': 'descStock', 'crypto': 'descCrypto',
                                        'realestate': 'descRealEstate', 'mortgage': 'descMortgage', 
                                        'pension_cash': 'descPensionCash', 'pension_3a_cash': 'descPension3aCash', 'pension_3a_fund': 'descPension3aFund',
                                        'managed_fund': 'descManagedFund', 'pension_3a_managed': 'descPension3aManaged'
                                    };
                                    
                                    const systemKey = systemDescMap[asset.id];
                                    const hardcodedDefaults = [
                                        'Liquide Mittel und Girokonten', 'Investmentfonds und passive ETFs', 'Direktinvestitionen in Einzelaktien',
                                        'Kryptowährungen wie BTC, ETH', 'Liegenschaften, Haus, Wohnung', 'Hypothekarische Belastungen',
                                        'Berufliche Vorsorge (2. Säule) / Pensionsguthaben', 'Säule 3a Sparkonto (Vorsorgeguthaben Cash)',
                                        'Säule 3a Wertschriftenlösung (Vorsorgeguthaben Fonds)', 'Robo-Advisor oder Fonds ohne Einzelkurse (z.B. TrueWealth)',
                                        'Säule 3a Fondslösung über Gesamtwert (z.B. Viac, frankly)'
                                    ];

                                    const displayDesc = (systemKey && (!asset.description || hardcodedDefaults.includes(asset.description))) 
                                        ? safeT(systemKey, asset.description) 
                                        : asset.description;

                                    return (
                                        <div key={asset.id} className="p-4 bg-gray-50 dark:bg-slate-800/50 border border-gray-200 dark:border-slate-700 rounded-xl">
                                            <div className="flex items-center gap-2 mb-2">
                                                <span className="font-bold text-sm text-slate-800 dark:text-slate-100">{getTranslatedAsset(asset)}</span>
                                                <span className="text-[10px] font-mono bg-gray-200 dark:bg-slate-700 text-gray-500 dark:text-gray-400 px-2 py-0.5 rounded-md">{asset.id}</span>
                                            </div>
                                            <input 
                                                type="text" 
                                                value={displayDesc || ''} 
                                                onChange={e => updateAssetDesc(asset.id, e.target.value)}
                                                placeholder={safeT('placeholderAssetDesc', 'Beschreibung (Optional)')}
                                                className="w-full p-2 border border-gray-300 dark:border-slate-600 rounded-lg dark:bg-slate-900 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                                            />
                                        </div>
                                    );
                                })}
                            </div>

                            <div className="pt-4 border-t border-gray-200 dark:border-slate-700 shrink-0">
                                <label className="block font-bold mb-3 text-xs text-gray-400 uppercase tracking-wider">{safeT('labelNewAssetClass', 'Neue Asset-Klasse erstellen')}</label>
                                <div className="flex flex-col md:flex-row gap-3">
                                    <input 
                                        type="text" value={newAssetName} onChange={e=>setNewAssetName(e.target.value)} 
                                        placeholder={safeT('placeholderAssetName', 'Name (z.B. Rohstoffe)')} 
                                        className="w-full md:w-1/3 p-2.5 border border-gray-300 dark:border-slate-600 rounded-lg dark:bg-slate-800 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                                    />
                                    <input 
                                        type="text" value={newAssetDesc} onChange={e=>setNewAssetDesc(e.target.value)} 
                                        placeholder={safeT('placeholderAssetDesc', 'Beschreibung (Optional)')} 
                                        className="flex-1 p-2.5 border border-gray-300 dark:border-slate-600 rounded-lg dark:bg-slate-800 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                                        onKeyDown={e=>e.key==='Enter' && addAssetClass()}
                                    />
                                    <button onClick={addAssetClass} className="bg-gray-800 dark:bg-slate-700 text-white px-4 py-2.5 rounded-lg font-bold text-sm hover:bg-gray-700 dark:hover:bg-slate-600 transition-colors shadow-sm shrink-0">
                                        {safeT('btnAdd', 'Hinzufügen')}
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}

                    {activeTab === 'ai' && (
                        <div className="space-y-6">
                            <label className="flex items-center gap-3 p-4 bg-gray-50 dark:bg-slate-800/50 border border-gray-200 dark:border-slate-700 rounded-xl cursor-pointer hover:bg-gray-100 dark:hover:bg-slate-800 transition-colors">
                                <input 
                                    type="checkbox" 
                                    checked={localSettings.aiEnabled} 
                                    onChange={(e) => setLocalSettings({...localSettings, aiEnabled: e.target.checked})}
                                    className="w-5 h-5 accent-blue-600"
                                />
                                <div>
                                    <div className="font-bold text-sm">{safeT('settingsAiEnable', 'KI Beleg-Scanner aktivieren')}</div>
                                    <div className="text-xs text-gray-500 dark:text-gray-400">{safeT('settingsAiEnableDesc', 'Ermöglicht das Auslesen von PDF-Rechnungen und Dokumenten.')}</div>
                                </div>
                            </label>

                            {/* FinBundle Trading Agent Opt-In */}
                            <div className={`p-4 rounded-xl border transition-all space-y-3 ${localSettings.tradingAgentEnabled ? 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-300 dark:border-emerald-800' : 'bg-gray-50 dark:bg-slate-800/50 border-gray-200 dark:border-slate-700'}`}>
                                <label className="flex items-start gap-3 cursor-pointer">
                                    <input 
                                        type="checkbox" 
                                        checked={Boolean(localSettings.tradingAgentEnabled)} 
                                        disabled={!localSettings.aiEnabled}
                                        onChange={(e) => setLocalSettings({...localSettings, tradingAgentEnabled: e.target.checked})}
                                        className="w-5 h-5 mt-0.5 accent-emerald-600 cursor-pointer"
                                    />
                                    <div className="flex-1">
                                        <div className="font-bold text-sm flex items-center gap-2 flex-wrap">
                                            <span>{safeT('settingsTradingAgentEnable', 'FinBundle Trading Agent aktivieren (Cloud-KI)')}</span>
                                            <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-300">
                                                Opt-In
                                            </span>
                                        </div>
                                        <div className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                                            {safeT('settingsTradingAgentDesc', 'Schaltet das Trading-Agent-Modul (Ansichten → Trading Agent) sowie die Instituts-Gebührenprofile im PropertyEditor frei. Analysiert Depot, Watchlist und EODHD-Marktdaten unter Berücksichtigung von Courtage (Hausbank vs. Broker).')}
                                        </div>
                                    </div>
                                </label>

                                {localSettings.tradingAgentEnabled && (
                                    <div className="space-y-3 pt-2 border-t border-emerald-200/70 dark:border-emerald-800/50">
                                        <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-700/70 text-[11px] text-amber-900 dark:text-amber-200 flex items-start gap-2">
                                            <Icon name="AlertTriangle" size={14} className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                                            <span>
                                                <strong>{safeT('settingsTradingAgentWarnTitle', 'KI-Warnhinweis:')}</strong> {safeT('settingsTradingAgentWarnText', 'Alle Vorschläge des Trading Agents sind KI-generiert, stellen keine Anlage-, Steuer- oder Rechtsberatung dar und bilden nicht zwingend eine optimale Lösung. Gebührenprofile werden direkt am Bank-Institut im PropertyEditor gepflegt.')}
                                            </span>
                                        </div>

                                        <div className="flex flex-wrap gap-2 text-[11px]">
                                            {(() => {
                                                const hasCloud = Boolean(localSettings.aiApiKeys?.gemini || localSettings.aiApiKeys?.openai || localSettings.aiApiKeys?.anthropic);
                                                const hasEodhd = Boolean(localSettings.finApiKeys?.eodhd);
                                                return (
                                                    <>
                                                        <span className={`px-2.5 py-1 rounded-lg font-bold flex items-center gap-1.5 ${hasCloud ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300' : 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300'}`}>
                                                            <Icon name={hasCloud ? 'CheckCircle' : 'AlertTriangle'} size={12} />
                                                            {hasCloud ? safeT('settingsTaCloudKeyReady', 'Cloud-KI Key bereit') : safeT('settingsTaCloudKeyRequired', 'Mind. 1 Cloud-KI Key unten erforderlich')}
                                                        </span>
                                                        <span className={`px-2.5 py-1 rounded-lg font-bold flex items-center gap-1.5 ${hasEodhd ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300' : 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300'}`}>
                                                            <Icon name={hasEodhd ? 'CheckCircle' : 'Info'} size={12} />
                                                            {hasEodhd ? safeT('settingsTaEodhdReady', 'EODHD Marktdaten bereit') : safeT('settingsTaEodhdOptional', 'EODHD Key optional (Tab Allgemein)')}
                                                        </span>
                                                    </>
                                                );
                                            })()}
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                                            <div>
                                                <label className="block text-[10px] font-bold uppercase text-gray-500 mb-1">{safeT('settingsTaDefaultMandate', 'Standard-Mandat')}</label>
                                                <select
                                                    value={localSettings.tradingAgentDefaults?.mandate || 'optimize'}
                                                    onChange={e => setLocalSettings({
                                                        ...localSettings,
                                                        tradingAgentDefaults: { ...(localSettings.tradingAgentDefaults || {}), mandate: e.target.value }
                                                    })}
                                                    className="w-full p-2 rounded-lg border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs"
                                                >
                                                    <option value="optimize">{safeT('taMandateOptimize', 'Portfolio optimieren')}</option>
                                                    <option value="watchlist_entry">{safeT('taMandateWatchlist', 'Watchlist & Neueinstiege')}</option>
                                                    <option value="dividends">{safeT('taMandateDividends', 'Dividenden-Ausbau')}</option>
                                                    <option value="max_return">{safeT('taMandateMaxReturn', 'Maximaler Gewinn')}</option>
                                                    <option value="defensive">{safeT('taMandateDefensive', 'Kapitalschutz')}</option>
                                                </select>
                                            </div>
                                            <div>
                                                <label className="block text-[10px] font-bold uppercase text-gray-500 mb-1">{safeT('settingsTaMaxFeeDrag', 'Max. Gebühren-Drag (%)')}</label>
                                                <input
                                                    type="number"
                                                    step="0.25"
                                                    min="0.1"
                                                    max="5"
                                                    value={localSettings.tradingAgentDefaults?.maxFeeDragPct ?? 1.25}
                                                    onChange={e => setLocalSettings({
                                                        ...localSettings,
                                                        tradingAgentDefaults: { ...(localSettings.tradingAgentDefaults || {}), maxFeeDragPct: Number(e.target.value) }
                                                    })}
                                                    className="w-full p-2 rounded-lg border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs font-mono"
                                                />
                                            </div>
                                            <div className="flex items-end">
                                                <label className="flex items-center gap-2 p-2 rounded-lg bg-white dark:bg-slate-900 border border-gray-300 dark:border-slate-600 w-full cursor-pointer">
                                                    <input
                                                        type="checkbox"
                                                        checked={localSettings.tradingAgentDefaults?.estvGuard !== false}
                                                        onChange={e => setLocalSettings({
                                                            ...localSettings,
                                                            tradingAgentDefaults: { ...(localSettings.tradingAgentDefaults || {}), estvGuard: e.target.checked }
                                                        })}
                                                        className="accent-amber-600"
                                                    />
                                                    <span className="text-[11px] font-semibold truncate">{safeT('settingsTaEstvGuard', 'ESTV 6M-Wächter')}</span>
                                                </label>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>

                            <div className={`transition-opacity duration-300 ${localSettings.aiEnabled ? 'opacity-100' : 'opacity-50 pointer-events-none'}`}>
                                
                                <h4 className="font-bold mb-3 text-xs text-gray-400 uppercase tracking-wider">{safeT('labelAvailableModels', 'Lokale Modelle (Ollama)')}</h4>
                                <div className="space-y-2 mb-6">
                                    {localSettings.aiModels.map(model => (
                                        <div key={model.id} className="flex justify-between items-center p-3 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-lg shadow-sm">
                                            <div>
                                                <div className="font-bold text-sm text-slate-800 dark:text-slate-200">{model.name}</div>
                                                <div className="text-xs font-mono text-gray-500">{model.id}</div>
                                            </div>
                                            <button onClick={() => removeAiModel(model.id)} className="text-red-500 hover:text-red-700 p-2 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors">
                                                <Icon name="Trash" size={16} />
                                            </button>
                                        </div>
                                    ))}
                                </div>

                                <div className="pt-2 mb-8 border-b border-gray-200 dark:border-slate-700 pb-8">
                                    <label className="block font-bold mb-3 text-xs text-gray-400 uppercase tracking-wider">{safeT('labelNewModel', 'Neues lokales Modell (Ollama String) hinzufügen')}</label>
                                    <div className="flex flex-col sm:flex-row gap-3">
                                        <input 
                                            type="text" value={newAiModelId} onChange={e=>setNewAiModelId(e.target.value)} 
                                            placeholder={safeT('placeholderModelId', 'Modell-ID (z.B. mistral:latest)')} 
                                            className="w-full sm:w-1/2 p-2.5 border border-gray-300 dark:border-slate-600 rounded-lg dark:bg-slate-800 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                                        />
                                        <input 
                                            type="text" value={newAiModelName} onChange={e=>setNewAiModelName(e.target.value)} 
                                            placeholder={safeT('placeholderModelName', 'Anzeigename (z.B. Mistral 7B)')} 
                                            className="w-full sm:w-1/2 p-2.5 border border-gray-300 dark:border-slate-600 rounded-lg dark:bg-slate-800 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                                            onKeyDown={e=>e.key==='Enter' && addAiModel()}
                                        />
                                        <button onClick={addAiModel} className="bg-gray-800 dark:bg-slate-700 text-white px-4 py-2.5 rounded-lg font-bold text-sm hover:bg-gray-700 dark:hover:bg-slate-600 transition-colors shadow-sm shrink-0">
                                            {safeT('btnAdd', 'Hinzufügen')}
                                        </button>
                                    </div>
                                    <p className="text-xs text-gray-500 mt-2">{safeT('settingsAiNotice', "Das Modell muss über deine lokale Ollama Installation verfügbar sein (z.B. via 'ollama run ...').")}</p>
                                </div>

                                <div>
                                    <h4 className="font-bold mb-2 text-xs text-indigo-500 uppercase tracking-wider flex items-center gap-2">
                                        <Icon name="Cloud" size={14} /> {safeT('labelCloudAi', 'Externe Cloud-KIs (Anonymisiert)')}
                                    </h4>
                                    <p className="text-xs text-gray-500 dark:text-gray-400 mb-5">
                                        {safeT('cloudAiDesc', 'Hinterlege hier API-Keys für externe Anbieter. PDF-Daten werden vor der Übermittlung an die Cloud lokal anonymisiert (Kontonamen, IBANs etc. werden entfernt).')}
                                    </p>

                                    <div className="space-y-4">
                                        <div className="bg-slate-50 dark:bg-slate-800/50 p-4 border border-gray-200 dark:border-slate-700 rounded-xl">
                                            <label className="block text-sm font-bold text-gray-700 dark:text-gray-300 mb-1">{safeT('keyOpenAiApiKey', 'OpenAI API-Key (ChatGPT)')}</label>
                                            <input 
                                                type="password" 
                                                value={localSettings.aiApiKeys?.openai || ''}
                                                onChange={e => updateApiKey('openai', e.target.value)}
                                                placeholder="sk-..." 
                                                className="w-full max-w-lg p-2.5 border border-gray-300 dark:border-slate-600 rounded-lg dark:bg-slate-900 text-sm outline-none focus:ring-2 focus:ring-indigo-500"
                                            />
                                            <p className="text-[10px] text-gray-400 mt-1">{safeT('descOpenAiApiKey', 'Aktiviert aktuelle OpenAI-Modelle wie GPT-6.2 Sol, GPT-6.1 Terra und GPT-6 Luna im Beleg-Scanner.')}</p>
                                        </div>

                                        <div className="bg-slate-50 dark:bg-slate-800/50 p-4 border border-gray-200 dark:border-slate-700 rounded-xl">
                                            <label className="block text-sm font-bold text-gray-700 dark:text-gray-300 mb-1">{safeT('keyGeminiApiKey', 'Google Gemini API-Key')}</label>
                                            <input 
                                                type="password" 
                                                value={localSettings.aiApiKeys?.gemini || ''}
                                                onChange={e => updateApiKey('gemini', e.target.value)}
                                                placeholder="AIza..." 
                                                className="w-full max-w-lg p-2.5 border border-gray-300 dark:border-slate-600 rounded-lg dark:bg-slate-900 text-sm outline-none focus:ring-2 focus:ring-indigo-500"
                                            />
                                            <p className="text-[10px] text-gray-400 mt-1">{safeT('descGeminiApiKey', 'Aktiviert aktuelle Google-Modelle wie Gemini Helium, Gemini 4 Hydrogen/Neon und Gemini 3.8 Flash im Beleg-Scanner.')}</p>
                                        </div>

                                        <div className="bg-slate-50 dark:bg-slate-800/50 p-4 border border-gray-200 dark:border-slate-700 rounded-xl">
                                            <label className="block text-sm font-bold text-gray-700 dark:text-gray-300 mb-1">{safeT('keyAnthropicApiKey', 'Anthropic API-Key (Claude)')}</label>
                                            <input 
                                                type="password" 
                                                value={localSettings.aiApiKeys?.anthropic || ''}
                                                onChange={e => updateApiKey('anthropic', e.target.value)}
                                                placeholder="sk-ant-..." 
                                                className="w-full max-w-lg p-2.5 border border-gray-300 dark:border-slate-600 rounded-lg dark:bg-slate-900 text-sm outline-none focus:ring-2 focus:ring-indigo-500"
                                            />
                                            <p className="text-[10px] text-gray-400 mt-1">{safeT('descAnthropicApiKey', 'Aktiviert aktuelle Anthropic-Modelle wie Claude Sonnet 5.5, Haiku 5.5 und Opus 5.5 im Beleg-Scanner.')}</p>
                                        </div>
                                    </div>
                                </div>

                            </div>
                        </div>
                    )}

                    {activeTab === 'general' && (
                        <div className="space-y-8">
                            <div className="space-y-4 max-w-sm">
                                <div>
                                    <label className="block font-bold mb-2 text-sm text-gray-700 dark:text-gray-300">{safeT('labelBaseCurrency', 'Basiswährung')}</label>
                                    <select className="w-full p-2.5 border border-gray-300 dark:border-slate-600 rounded-lg dark:bg-slate-800 bg-transparent text-sm outline-none focus:ring-2 focus:ring-blue-500" value={localSettings.baseCurrency||'CHF'} onChange={e=>setLocalSettings({...localSettings, baseCurrency: e.target.value})}>
                                        <option className="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">CHF</option>
                                        <option className="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">USD</option>
                                        <option className="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100">EUR</option>
                                    </select>
                                </div>
                                <div className="flex flex-col gap-2 mt-4">
                                    <label className="text-sm font-bold text-gray-700 dark:text-slate-300">
                                        {safeT('settingsChartEngine', 'Standard Chart-Engine')}
                                    </label>
                                    <select
                                        value={localSettings.chartEngine || 'echarts'}
                                        onChange={(e) => setLocalSettings({...localSettings, chartEngine: e.target.value})}
                                        className="p-2.5 text-sm rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 outline-none">
                                        <option value="chartjs">Chart.js</option>
                                        <option value="echarts">Apache ECharts</option>
                                        <option value="plotly">Plotly.js</option>
                                    </select>
                                    <p className="text-xs text-gray-400">
                                        {safeT('settingsChartEngineDesc', 'Bestimmt, welche Engine standardmäßig zur Visualisierung der Finanzdaten genutzt wird.')}
                                    </p>
                                </div>

                                <div className="flex flex-col gap-2 mt-4 pt-4 border-t border-gray-200 dark:border-slate-700">
                                    <label className="text-sm font-bold text-gray-700 dark:text-slate-300 flex items-center gap-1.5">
                                        <Icon name="Calendar" size={14} className="text-blue-500" />
                                        {safeT('settingsReportStartTitle', 'Standard-Startzeitpunkt für Reports')}
                                    </label>
                                    <select
                                        value={localSettings.reportStartMode || 'prev_year_start'}
                                        onChange={(e) => setLocalSettings({ ...localSettings, reportStartMode: e.target.value })}
                                        className="p-2.5 text-sm rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 outline-none"
                                    >
                                        <option value="prev_year_start">{safeT('reportStartPrevYear', 'Vorjahr (01.01. Vorjahr)')}</option>
                                        <option value="current_year_start">{safeT('reportStartCurrentYear', 'Laufendes Jahr (01.01. YTD)')}</option>
                                        <option value="last_12m">{safeT('reportStartLast12M', 'Letzte 12 Monate')}</option>
                                        <option value="last_3y">{safeT('reportStartLast3Y', 'Letzte 3 Jahre')}</option>
                                        <option value="last_5y">{safeT('reportStartLast5Y', 'Letzte 5 Jahre')}</option>
                                        <option value="custom_date">{safeT('reportStartCustom', 'Benutzerdefiniertes Startdatum')}</option>
                                    </select>
                                    {localSettings.reportStartMode === 'custom_date' && (
                                        <input
                                            type="date"
                                            value={localSettings.reportStartDate || `${new Date().getFullYear() - 1}-01-01`}
                                            onChange={(e) => setLocalSettings({ ...localSettings, reportStartDate: e.target.value })}
                                            className="p-2.5 text-sm font-mono rounded-xl border border-blue-300 dark:border-blue-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-blue-500"
                                        />
                                    )}
                                    <p className="text-xs text-gray-400">
                                        {safeT('settingsReportStartDesc', 'Legt den standardmässigen Beginn im Report-Header beim Öffnen der App oder eines Projekts fest.')}
                                    </p>
                                </div>
                            </div>

                            <div className="border-t border-gray-200 dark:border-slate-700 pt-6">
                                <h4 className="font-bold mb-2 text-xs text-indigo-500 uppercase tracking-wider flex items-center gap-2">
                                    <Icon name="Database" size={14} /> {safeT('labelFinApi', 'Finanz-APIs (Marktdaten)')}
                                </h4>
                                <p className="text-xs text-gray-500 dark:text-gray-400 mb-5">
                                    {safeT('finApiDesc', 'Hinterlege hier deine API-Schlüssel für externe Kursdaten-Anbieter, um Marktwerte automatisch zu synchronisieren.')}
                                </p>

                                <div className="space-y-4">
                                    <div className="bg-slate-50 dark:bg-slate-800/50 p-4 border border-gray-200 dark:border-slate-700 rounded-xl">
                                        <label className="block text-sm font-bold text-gray-700 dark:text-gray-300 mb-1">{safeT('keyEodhdApiKey', 'EODHD API-Key (EOD Historical Data)')}</label>
                                        <input 
                                            type="password" 
                                            value={localSettings.finApiKeys?.eodhd || ''}
                                            onChange={e => updateFinApiKey('eodhd', e.target.value)}
                                            placeholder="65a..." 
                                            className="w-full max-w-lg p-2.5 border border-gray-300 dark:border-slate-600 rounded-lg dark:bg-slate-900 text-sm outline-none focus:ring-2 focus:ring-indigo-500"
                                        />
                                        <p className="text-[10px] text-gray-400 mt-1">{safeT('descEodhdApiKey', 'Erlaubt den Abruf von weltweiten End-of-Day Kursen via eodhd.com.')}</p>
                                    </div>

                                    <div className="bg-slate-50 dark:bg-slate-800/50 p-4 border border-gray-200 dark:border-slate-700 rounded-xl">
                                        <label className="block text-sm font-bold text-gray-700 dark:text-gray-300 mb-1">{safeT('keyAlphaVantageApiKey', 'Alpha Vantage API-Key')}</label>
                                        <input 
                                            type="password" 
                                            value={localSettings.finApiKeys?.alphavantage || ''}
                                            onChange={e => updateFinApiKey('alphavantage', e.target.value)}
                                            placeholder="ALPH..." 
                                            className="w-full max-w-lg p-2.5 border border-gray-300 dark:border-slate-600 rounded-lg dark:bg-slate-900 text-sm outline-none focus:ring-2 focus:ring-indigo-500"
                                        />
                                        <p className="text-[10px] text-gray-400 mt-1">{safeT('descAlphaVantageApiKey', 'Erlaubt den Abruf von Aktienkursen via alphavantage.co (Max 25 Aufrufe/Tag im Free-Tier).')}</p>
                                    </div>

                                    {/* Firmen- & Banklogos (Offline-Cache) */}
                                    <div className="bg-slate-50 dark:bg-slate-800/50 p-4 border border-gray-200 dark:border-slate-700 rounded-xl space-y-3">
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <label className="flex items-center gap-2.5 cursor-pointer">
                                                <input
                                                    type="checkbox"
                                                    checked={localSettings.showAssetLogos !== false}
                                                    onChange={e => setLocalSettings({ ...localSettings, showAssetLogos: e.target.checked })}
                                                    className="w-4 h-4 accent-blue-600 rounded cursor-pointer"
                                                />
                                                <span className="text-sm font-bold text-gray-700 dark:text-gray-200">
                                                    {safeT('settingsShowAssetLogos', 'Firmen- & Banklogos anzeigen (Offline-Cache)')}
                                                </span>
                                            </label>
                                            <div className="flex items-center gap-2 text-[11px]">
                                                <span className="px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-mono font-bold">
                                                    {Object.keys(data?.logoCache || {}).length} {safeT('labelLogosCached', 'Logos gecacht')}
                                                </span>
                                                {Object.keys(data?.logoCache || {}).length > 0 && (
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            updateTreeData({ logoCache: {} });
                                                            if (showToast) showToast(safeT('msgLogoCacheCleared', 'Logo-Cache geleert.'), 'info');
                                                        }}
                                                        className="px-2 py-0.5 rounded-md bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 font-bold cursor-pointer"
                                                    >
                                                        {safeT('btnClearCache', 'Cache leeren')}
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                        <div>
                                            <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                                                {safeT('keyLogoDevApiKey', 'Logo.dev Publishable Key (Optional)')}
                                            </label>
                                            <input 
                                                type="password" 
                                                value={localSettings.finApiKeys?.logodev || ''}
                                                onChange={e => updateFinApiKey('logodev', e.target.value)}
                                                placeholder="pk_..." 
                                                className="w-full max-w-lg p-2 border border-gray-300 dark:border-slate-600 rounded-lg dark:bg-slate-900 text-xs outline-none focus:ring-2 focus:ring-indigo-500"
                                            />
                                            <p className="text-[10px] text-gray-400 mt-1">
                                                {safeT('descLogoDevApiKey', 'Aktien-, ETF- & Krypto-Logos werden automatisch via Elbstream Logo API (ohne Key) & EODHD geladen und lokal als 64×64 PNG gecacht. Ein kostenloser Logo.dev-Key erweitert optional die Trefferquote für Banken & Nischenwerte.')}
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className="border-t border-gray-200 dark:border-slate-700 pt-6">
                                <label className="block font-bold mb-4 text-sm text-gray-700 dark:text-gray-300">{safeT('labelSaveMethod', 'Speichermethode für Projekte')}</label>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div 
                                        className={`p-4 border-2 rounded-2xl cursor-pointer transition-all ${localSettings.saveMethod === 'plaintext' ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20' : 'border-gray-200 dark:border-slate-700 hover:border-gray-300'}`}
                                        onClick={() => setLocalSettings({...localSettings, saveMethod: 'plaintext'})}
                                    >
                                        <div className="font-bold flex items-center gap-2 text-slate-800 dark:text-slate-200"><Icon name="FileText" /> {safeT('savePlaintext', 'Klartext (JSON)')}</div>
                                        <div className="text-xs mt-1 text-gray-500 dark:text-gray-400">{safeT('savePlaintextDesc', 'Schnell, Standardformat, nicht verschlüsselt.')}</div>
                                    </div>
                                    <div 
                                        className={`p-4 border-2 rounded-2xl cursor-pointer transition-all ${localSettings.saveMethod === 'zip' ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20' : 'border-gray-200 dark:border-slate-700 hover:border-gray-300'}`}
                                        onClick={() => setLocalSettings({...localSettings, saveMethod: 'zip'})}
                                    >
                                        <div className="font-bold flex items-center gap-2 text-slate-800 dark:text-slate-200"><Icon name="Archive" /> {safeT('saveZip', 'Verschlüsseltes ZIP')}</div>
                                        <div className="text-xs mt-1 text-gray-500 dark:text-gray-400">{safeT('saveZipDesc', 'Sehr sicher, erfordert PIN beim Speichern und Laden.')}</div>
                                    </div>
                                </div>
                                
                                <div className="mt-4 p-4 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-900/40 rounded-xl">
                                    <p className="text-xs text-amber-800 dark:text-amber-400">
                                        <strong>{safeT('importantNotice', 'Wichtiger Hinweis:')}</strong> {safeT('zipWarning', 'Beim verschlüsselten ZIP wird das gesamte Projekt mittels AES-256 gesichert. FinBundle speichert diesen PIN niemals dauerhaft. Ohne den PIN sind die Daten unwiederbringlich verloren!')}
                                    </p>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
                
                <div className="p-4 border-t border-gray-200 dark:border-slate-800 bg-gray-50 dark:bg-slate-800/50 flex justify-end gap-3 shrink-0">
                    <button onClick={() => setModalObj(null)} className="px-5 py-2.5 text-gray-600 font-medium hover:bg-gray-200 rounded-lg dark:text-gray-300 dark:hover:bg-slate-700 text-sm transition-colors">{safeT('btnCancel', 'Abbrechen')}</button>
                    <button onClick={handleSaveSettings} className="px-5 py-2.5 bg-blue-600 text-white font-bold rounded-lg hover:bg-blue-700 text-sm shadow-md transition-colors">{safeT('btnSaveSettings', 'Einstellungen speichern')}</button>
                </div>
            </div>
        </div>
    );
};

module.exports = SettingsModal;