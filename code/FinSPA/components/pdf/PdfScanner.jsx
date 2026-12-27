const React = require('react');
const { useState, useMemo, useEffect, useCallback } = React;

const getRequire = () => { try { return require; } catch (e) { return () => ({}); } };
const safeRequire = getRequire();
const Icon = safeRequire('../Icons.jsx') || window.Icon || (({ name }) => <span>[{name}]</span>);

const {
    getLocalTodayStr,
    makeUniqueBookingId,
    parseSignedAmountSafe,
    parseAmountSafe,
    parseOptionalNumber,
    normalizeIsoDate,
    normalizeFingerprintText,
    escapeRegex,
    ALL_FINBUNDLE_TYPES,
    EMPTY_PENSION_DATA,
    detectDocumentProfileLocal,
    sanitizePdfText,
    desanitizeText,
    auditPiiText,
    extractPdfDocument,
    isSupportedImageFile,
    isSupportedPdfFile,
    readImageFilesAsPages,
    runLocalTesseractOcr
} = require('./pdfExtractionUtils.js');

const {
    isCloudModelFn,
    isLikelyVisionModel,
    parseJsonFromLlm,
    buildPensionSystemPrompt,
    buildStandardSystemPrompt,
    callSelectedModel
} = require('./pdfLlmService.js');

const VisualBlackoutCanvas = require('./VisualBlackoutCanvas.jsx');

const PdfScanner = ({ setModalObj, data, updateTreeData, selectedNode, setSelectedNode, fCur, showToast, t }) => {
    const safeT = (key, fallback) => (t && t(key) && t(key) !== key ? t(key) : fallback);
    const baseCurrency = data?.settings?.baseCurrency || 'CHF';
    const notify = (msg, type = 'info') => {
        const fn = showToast || (typeof window !== 'undefined' && window.showToast);
        if (typeof fn === 'function') fn(msg, type);
        else if (type === 'warning' || type === 'error') alert(msg);
    };

    // Core processing states
    const [isLoading, setIsLoading] = useState(false);
    const [isLlmProcessing, setIsLlmProcessing] = useState(false);
    const [extractedText, setExtractedText] = useState('');
    const [extractedPages, setExtractedPages] = useState([]);
    const [pageImages, setPageImages] = useState([]);
    const [analyzedVisionPages, setAnalyzedVisionPages] = useState([]);
    const [docDiagnostics, setDocDiagnostics] = useState(null);
    const [preferVisualMode, setPreferVisualMode] = useState(false);
    const [processingStatus, setProcessingStatus] = useState('');
    const [error, setError] = useState('');

    // Drag & Drop + Protected PDF Password states
    const [isDragActive, setIsDragActive] = useState(false);
    const [rawPdfBytes, setRawPdfBytes] = useState(null);
    const [rawPdfName, setRawPdfName] = useState('');
    const [pendingProtectedPdf, setPendingProtectedPdf] = useState(null);
    const [pdfPasswordInput, setPdfPasswordInput] = useState('');
    const [pdfPasswordError, setPdfPasswordError] = useState('');

    // Document profile
    const [docProfile, setDocProfile] = useState('auto');
    const [detectedProfile, setDetectedProfile] = useState('transactions');
    const effectiveProfile = docProfile === 'auto' ? detectedProfile : docProfile;
    const isPensionProfile = effectiveProfile === 'pension_pk' || effectiveProfile === 'pension_3a';

    // Privacy Review (Text) & Visual Blackout (Images)
    const [isReviewingText, setIsReviewingText] = useState(false);
    const [isBlackoutMode, setIsBlackoutMode] = useState(false);
    const [sanitizedPagesReview, setSanitizedPagesReview] = useState([]);
    const [activeDicts, setActiveDicts] = useState([]);
    const [sanitizationStats, setSanitizationStats] = useState({});
    const [customRedactInput, setCustomRedactInput] = useState('');
    const [customRedactedTerms, setCustomRedactedTerms] = useState([]);

    // Extracted results & Pension Package
    const [transactions, setTransactions] = useState([]);
    const [pensionData, setPensionData] = useState(null);
    const [applyBalanceFlag, setApplyBalanceFlag] = useState(true);
    const [balanceConflictMode, setBalanceConflictMode] = useState('update');
    const [applyPensionProfileFlag, setApplyPensionProfileFlag] = useState(true);
    const [applyInterestRateFlag, setApplyInterestRateFlag] = useState(true);
    const [createBuyInScenarioFlag, setCreateBuyInScenarioFlag] = useState(false);
    const [buyInScenarioAmount, setBuyInScenarioAmount] = useState('');
    const [buyInScenarioDate, setBuyInScenarioDate] = useState(() => `${new Date().getFullYear()}-12-15`);
    const [pensionPackageApplied, setPensionPackageApplied] = useState(false);

    const [selectedAssetId, setSelectedAssetId] = useState(() => (selectedNode?.type === 'asset' ? selectedNode.id : ''));
    const [showAppliedRows, setShowAppliedRows] = useState(false);

    // Models
    const [liveDiscoveredModels, setLiveDiscoveredModels] = useState([]);
    const [isRefreshingModels, setIsRefreshingModels] = useState(false);

    const availableModels = useMemo(() => {
        const tLocal = safeT('suffixLocal', '(Lokal)');
        const tCloud = safeT('suffixCloud', '(Cloud)');

        const baseLocal = (data?.settings?.aiModels && data.settings.aiModels.length > 0)
            ? [...data.settings.aiModels]
            : [
                { id: 'qwen3-coder:30b', name: `Qwen 3 Coder (30B) ${tLocal}` },
                { id: 'gpt-oss:20b', name: `GPT-OSS (20B) ${tLocal}` },
                { id: 'qwen2.5-coder:14b', name: `Qwen 2.5 Coder (14B) ${tLocal}` }
            ];

        const models = [...baseLocal];
        const seen = new Set(models.map(m => m.id));
        const pushUnique = (id, name) => {
            if (!id || seen.has(id)) return;
            seen.add(id);
            models.push({ id, name });
        };

        const keys = data?.settings?.aiApiKeys || {};
        if (keys.gemini) {
            pushUnique('gemini-helium', `Gemini Helium ${tCloud}`);
            pushUnique('gemini-4-hydrogen', `Gemini 4 Hydrogen ${tCloud}`);
            pushUnique('gemini-4-neon', `Gemini 4 Neon ${tCloud}`);
            pushUnique('gemini-3.8-flash', `Gemini 3.8 Flash ${tCloud}`);
            pushUnique('gemini-3.5-flash-lite', `Gemini 3.5 Flash-Lite ${tCloud}`);
        }
        if (keys.openai) {
            pushUnique('gpt-6-luna', `GPT-6 Luna ${tCloud}`);
            pushUnique('gpt-6.1-terra', `GPT-6.1 Terra ${tCloud}`);
            pushUnique('gpt-6.2-sol', `GPT-6.2 Sol ${tCloud}`);
            pushUnique('gpt-6.3-astra', `GPT-6.3 Astra ${tCloud}`);
        }
        if (keys.anthropic) {
            pushUnique('claude-haiku-5-5', `Claude Haiku 5.5 ${tCloud}`);
            pushUnique('claude-sonnet-5-5', `Claude Sonnet 5.5 ${tCloud}`);
            pushUnique('claude-opus-5-5', `Claude Opus 5.5 ${tCloud}`);
            pushUnique('claude-fable-5-2', `Claude Fable 5.2 ${tCloud}`);
        }

        liveDiscoveredModels.forEach(m => pushUnique(m.id, m.name));
        return models;
    }, [data?.settings?.aiModels, data?.settings?.aiApiKeys, liveDiscoveredModels, t]);

    const [selectedModel, setSelectedModel] = useState(() => availableModels[0]?.id || 'qwen3-coder:30b');

    const refreshModelsLive = async () => {
        setIsRefreshingModels(true);
        const keys = data?.settings?.aiApiKeys || {};
        const tLocal = safeT('suffixLocal', '(Lokal)');
        const tCloud = safeT('suffixCloud', '(Cloud)');
        const found = [];

        try {
            if (keys.gemini) {
                try {
                    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${keys.gemini}`);
                    if (r.ok) {
                        const j = await r.json();
                        (j.models || [])
                            .filter(m => m.supportedGenerationMethods?.includes('generateContent'))
                            .map(m => ({ id: m.name.replace('models/', ''), display: m.displayName }))
                            .filter(m => /^gemini-(3|4|helium|5)/i.test(m.id) && !/(tts|live|image|embedding|audio|robotics|aqa)/i.test(m.id))
                            .slice(0, 12)
                            .forEach(m => found.push({ id: m.id, name: `${m.display || m.id} ${tCloud}` }));
                    }
                } catch (e) {}
            }

            if (keys.openai) {
                try {
                    const r = await fetch('https://api.openai.com/v1/models', {
                        headers: { Authorization: `Bearer ${keys.openai}` }
                    });
                    if (r.ok) {
                        const j = await r.json();
                        (j.data || [])
                            .map(m => m.id)
                            .filter(id => /^gpt-(5\.6|6|7)/i.test(id) && !/(audio|realtime|transcribe|image|tts|whisper|embedding|live)/i.test(id))
                            .sort()
                            .reverse()
                            .slice(0, 10)
                            .forEach(id => found.push({ id, name: `${id} ${tCloud}` }));
                    }
                } catch (e) {}
            }

            if (keys.anthropic) {
                try {
                    const r = await fetch('https://api.anthropic.com/v1/models', {
                        headers: {
                            'x-api-key': keys.anthropic,
                            'anthropic-version': '2023-06-01',
                            'anthropic-dangerous-direct-browser-access': 'true'
                        }
                    });
                    if (r.ok) {
                        const j = await r.json();
                        (j.data || [])
                            .slice(0, 8)
                            .forEach(m => found.push({ id: m.id, name: `${m.display_name || m.id} ${tCloud}` }));
                    }
                } catch (e) {}
            }

            try {
                const r = await fetch('http://localhost:11434/api/tags');
                if (r.ok) {
                    const j = await r.json();
                    (j.models || []).forEach(m => found.push({ id: m.name, name: `${m.name} ${tLocal}` }));
                }
            } catch (e) {}

            setLiveDiscoveredModels(found);
            notify(
                found.length > 0
                    ? `${found.length} ${safeT('msgModelsRefreshed', 'aktuelle Modelle live geladen.')}`
                    : safeT('msgModelsRefreshStandard', 'Standard-Modellliste (2026/2027) aktiv.'),
                'info'
            );
        } finally {
            setIsRefreshingModels(false);
        }
    };

    useEffect(() => {
        if (!availableModels.some(m => m.id === selectedModel) && availableModels.length > 0) {
            setSelectedModel(availableModels[0].id);
        }
    }, [availableModels, selectedModel]);

    const activeBookingCategories = useMemo(() => {
        const base = data?.settings?.bookingCategories || {
            'Einzahlung': ['Lohn', 'Dividenden', 'Zinsen', 'Verkauf', 'Mieteinnahmen', 'Umbuchung Eingang', 'Sonstiges'],
            'Auszahlung': ['Steuern', 'Gebühren', 'Lebensmittel', 'Telekommunikation', 'Versicherungen', 'Verkehr', 'Umbuchung Ausgang', 'Sonstiges'],
            'Kauf': ['Investition', 'Reinvestition'],
            'Verkauf': ['Liquidation', 'Teilverkauf'],
            'Dividende': ['Ausschüttung'],
            'Zinszahlung': ['Zinsen', 'PK-Zinsgutschrift', 'Hypothekarzins', 'Sollzins'],
            'Wertanpassung': ['Marktbewertung', 'Performance', 'Abschreibung'],
            'Gebühr': ['Depotgebühr', 'Transaktionsgebühr', 'Verwaltungskosten'],
            'Abzahlung': ['Amortisation', 'Sondertilgung'],
            'Schulderhöhung': ['Aufstockung'],
            'Split': ['Aktiensplit', 'Reverse-Split', 'Spin-off']
        };

        const merged = {};
        Object.entries(base).forEach(([k, v]) => {
            merged[k] = Array.isArray(v) ? [...v] : [];
        });

        const ensureCats = (typeKey, extra) => {
            if (!merged[typeKey]) merged[typeKey] = [];
            extra.forEach(c => {
                if (!merged[typeKey].includes(c)) merged[typeKey].push(c);
            });
        };

        ensureCats('Einzahlung', ['Sparbeitrag Arbeitnehmer', 'Sparbeitrag Arbeitgeber', 'PK-Einkauf', 'Freizügigkeitseinlage', 'Säule 3a Beitrag', 'WEF-Rückzahlung', 'Sonstiges']);
        ensureCats('Auszahlung', ['WEF-Vorbezug', 'Kapitalbezug', 'Teilbezug', 'Scheidungsausgleich', 'Sonstiges']);
        ensureCats('Zinszahlung', ['PK-Zinsgutschrift', 'Zinsen']);
        ensureCats('Wertanpassung', ['Marktbewertung', 'Performance 1e / Fonds', 'Abschreibung']);
        ensureCats('Gebühr', ['Verwaltungskosten', 'Risikobeitrag', 'Depotgebühr', 'Transaktionsgebühr']);
        ensureCats('Kauf', ['Investition', 'Reinvestition', 'Direkteinzahlung']);
        ensureCats('Verkauf', ['Liquidation', 'Teilverkauf']);
        ensureCats('Dividende', ['Ausschüttung']);
        ensureCats('Umbuchung', ['Umbuchung Eingang', 'Umbuchung Ausgang']);
        ensureCats('Abzahlung', ['Amortisation', 'Sondertilgung']);
        ensureCats('Schulderhöhung', ['Aufstockung']);
        ensureCats('Split', ['Aktiensplit', 'Reverse-Split', 'Spin-off']);

        return merged;
    }, [data?.settings?.bookingCategories]);

    const availableTypes = useMemo(() => {
        const keys = Object.keys(activeBookingCategories);
        ALL_FINBUNDLE_TYPES.forEach(tKey => {
            if (!keys.includes(tKey)) keys.push(tKey);
        });
        return keys;
    }, [activeBookingCategories]);

    const getBankAssets = (node) => {
        let assets = [];
        if (node?.type === 'asset' && !node.isArchived) assets.push(node);
        if (node?.children) node.children.forEach(child => { assets = assets.concat(getBankAssets(child)); });
        return assets;
    };

    const allAssetsFlat = useMemo(() => {
        const list = [];
        (data?.banks || []).forEach(b => list.push(...getBankAssets(b)));
        return list;
    }, [data?.banks]);

    const recommendedPensionAssets = useMemo(() => {
        if (effectiveProfile === 'pension_pk') {
            return allAssetsFlat.filter(a => ['pension_cash', 'pension_fund'].includes(a.assetClass));
        }
        if (effectiveProfile === 'pension_3a') {
            return allAssetsFlat.filter(a => ['pension_3a_cash', 'pension_3a_fund', 'pension_3a_managed', 'managed_fund'].includes(a.assetClass));
        }
        return [];
    }, [allAssetsFlat, effectiveProfile]);

    useEffect(() => {
        if (!isPensionProfile) return;
        const current = allAssetsFlat.find(a => a.id === selectedAssetId);
        const isCurrentMatching = current && recommendedPensionAssets.some(r => r.id === current.id);
        if (!isCurrentMatching && recommendedPensionAssets.length === 1) {
            setSelectedAssetId(recommendedPensionAssets[0].id);
        }
    }, [isPensionProfile, recommendedPensionAssets, allAssetsFlat, selectedAssetId]);

    const selectedTargetAsset = useMemo(
        () => allAssetsFlat.find(a => a.id === selectedAssetId) || null,
        [allAssetsFlat, selectedAssetId]
    );

    const existingBalanceOnDate = useMemo(() => {
        if (!selectedTargetAsset || !pensionData?.asOfDate) return null;
        return (selectedTargetAsset.balances || []).find(b => b.date === pensionData.asOfDate) || null;
    }, [selectedTargetAsset, pensionData?.asOfDate]);

    const duplicateFlags = useMemo(() => {
        if (!selectedAssetId || transactions.length === 0) return {};
        const targetAsset = allAssetsFlat.find(a => a.id === selectedAssetId);
        const existingBookings = (targetAsset?.bookings || []).filter(b => !b._isAutoValuation);

        const strictQuota = {};
        const looseQuota = {};
        existingBookings.forEach(b => {
            const amtKey = (b.type === 'Wertanpassung' ? Number(b.amount || 0) : Math.abs(Number(b.amount || 0))).toFixed(2);
            const looseKey = `${b.date}|${b.type}|${amtKey}`;
            const strictKey = `${looseKey}|${normalizeFingerprintText(b.comment || b.subCategory || '')}`;
            looseQuota[looseKey] = (looseQuota[looseKey] || 0) + 1;
            strictQuota[strictKey] = (strictQuota[strictKey] || 0) + 1;
        });

        const flags = {};
        transactions.forEach((tx, idx) => {
            if (tx.isApplied) return;
            const rawVal = tx.type === 'Wertanpassung' ? parseSignedAmountSafe(tx.amount) : parseAmountSafe(tx.amount);
            const amtKey = rawVal.toFixed(2);
            const looseKey = `${tx.date}|${tx.type}|${amtKey}`;
            const strictKey = `${looseKey}|${normalizeFingerprintText(tx.vendor || tx.category || '')}`;
            if ((strictQuota[strictKey] || 0) > 0) {
                strictQuota[strictKey] -= 1;
                if ((looseQuota[looseKey] || 0) > 0) looseQuota[looseKey] -= 1;
                flags[idx] = 'exact';
            } else if ((looseQuota[looseKey] || 0) > 0) {
                looseQuota[looseKey] -= 1;
                flags[idx] = 'possible';
            }
        });
        return flags;
    }, [transactions, selectedAssetId, allAssetsFlat]);

    const piiAuditFindings = useMemo(() => {
        if (!isReviewingText || sanitizedPagesReview.length === 0) return [];
        return auditPiiText(sanitizedPagesReview, data, safeT);
    }, [isReviewingText, sanitizedPagesReview, data]);

    const resetScanner = () => {
        setError('');
        setExtractedText('');
        setExtractedPages([]);
        setPageImages([]);
        setAnalyzedVisionPages([]);
        setDocDiagnostics(null);
        setPreferVisualMode(false);
        setTransactions([]);
        setPensionData(null);
        setPensionPackageApplied(false);
        setIsReviewingText(false);
        setIsBlackoutMode(false);
        setCustomRedactedTerms([]);
        setPendingProtectedPdf(null);
        setPdfPasswordInput('');
        setPdfPasswordError('');
        setRawPdfBytes(null);
        setRawPdfName('');
        setProcessingStatus('');
    };

    const handleApplyCustomRedaction = () => {
        const term = customRedactInput.trim();
        if (term.length < 2) return;
        const rx = new RegExp(escapeRegex(term), 'gi');
        let hits = 0;
        const updatedPages = sanitizedPagesReview.map(p => p.replace(rx, () => {
            hits++;
            return '[MANUELL_GESCHWÄRZT]';
        }));
        setSanitizedPagesReview(updatedPages);
        if (!customRedactedTerms.includes(term)) {
            setCustomRedactedTerms(prev => [...prev, term]);
        }
        setCustomRedactInput('');
        notify(
            hits > 0
                ? `"${term}" (${hits}×) ${safeT('pdfCustomRedactDone', 'auf allen Seiten geschwärzt.')}`
                : `"${term}" ${safeT('pdfCustomRedactNone', 'wurde im Text nicht gefunden.')}`,
            hits > 0 ? 'success' : 'info'
        );
    };

    // ========================================================================
    // PDF & IMAGE INGESTION (UPLOAD, DRAG & DROP, CLIPBOARD PASTE, PASSWORD)
    // ========================================================================

    const processPdfBytes = async (uint8Bytes, fileName, password = '', forceRenderImages = false) => {
        if (typeof window === 'undefined' || !window.pdfjsLib) {
            setError(safeT('pdfLibMissing', 'PDF.js Bibliothek ist nicht geladen. Bitte App neu laden.'));
            return;
        }

        setIsLoading(true);
        setError('');
        setPdfPasswordError('');
        setProcessingStatus(safeT('pdfLoading', 'Lese PDF-Strukturen lokal...'));

        try {
            const result = await extractPdfDocument(uint8Bytes, {
                password: password || undefined,
                forceRenderImages,
                onProgress: (msg) => setProcessingStatus(msg)
            });

            setPendingProtectedPdf(null);
            setPdfPasswordInput('');
            setRawPdfBytes(uint8Bytes);
            setRawPdfName(fileName || 'document.pdf');
            setDocDiagnostics(result.diagnostics);
            setExtractedPages(result.pagesArray);
            setExtractedText(result.fullText);
            setPageImages(result.pageImages);

            if (result.diagnostics.hasUsableText && !forceRenderImages) {
                const autoDetected = detectDocumentProfileLocal(result.fullText);
                setDetectedProfile(autoDetected);
                setPreferVisualMode(false);
            } else {
                // Empty, too short, or CMap-corrupted -> seamlessly switch to Visual (OCR / Vision) mode
                setPreferVisualMode(true);
                if (result.fullText.length > 20) {
                    setDetectedProfile(detectDocumentProfileLocal(result.fullText));
                }
            }
        } catch (err) {
            console.error('PDF Parse Fehler:', err);
            const isPasswordErr = err?.name === 'PasswordException' || err?.code === 1 || err?.code === 2;
            if (isPasswordErr) {
                setPendingProtectedPdf({ bytes: uint8Bytes, fileName: fileName || 'document.pdf' });
                setPdfPasswordError(
                    err?.code === 2
                        ? safeT('pdfWrongPassword', 'Das eingegebene PDF-Passwort ist falsch. Bitte erneut versuchen.')
                        : ''
                );
                setError('');
            } else {
                setError(
                    `${safeT('pdfParseError', 'Fehler beim Auslesen des PDFs')}: ${err?.message || 'Unbekannter Fehler'}`
                );
            }
        } finally {
            setIsLoading(false);
            setProcessingStatus('');
        }
    };

    const handleIncomingFiles = useCallback(async (fileList, appendImagesIfPossible = false) => {
        const files = Array.from(fileList || []).filter(Boolean);
        if (files.length === 0) return;

        const pdfFile = files.find(isSupportedPdfFile);
        const imageFiles = files.filter(isSupportedImageFile);

        if (!pdfFile && imageFiles.length === 0) {
            setError(safeT('pdfInvalidExtended', 'Nicht unterstütztes Dateiformat. Bitte PDF oder Bild (PNG, JPG, WebP, BMP) wählen.'));
            return;
        }

        // If user drops/selects a PDF
        if (pdfFile) {
            resetScanner();
            try {
                const arrayBuffer = await pdfFile.arrayBuffer();
                const bytes = new Uint8Array(arrayBuffer);
                await processPdfBytes(bytes, pdfFile.name, '', false);
            } catch (err) {
                setError(`${safeT('pdfParseError', 'Fehler beim Lesen der PDF-Datei')}: ${err?.message || err}`);
            }
            return;
        }

        // Otherwise image(s) / screenshots
        setIsLoading(true);
        setError('');
        setProcessingStatus(safeT('pdfLoadingImages', 'Lade Seitenbilder lokal...'));

        try {
            const startNum = appendImagesIfPossible ? pageImages.length + 1 : 1;
            const newImgs = await readImageFilesAsPages(imageFiles, startNum);

            if (appendImagesIfPossible && pageImages.length > 0) {
                const combined = [...pageImages, ...newImgs];
                setPageImages(combined);
                setDocDiagnostics((prev) => ({
                    ...(prev || { sourceType: 'image', charCount: 0, formFieldCount: 0, corruptedCount: 0, qualityLabel: 'image_only', hasUsableText: false }),
                    numPages: combined.length,
                    renderedImageCount: combined.length
                }));
                notify(`${newImgs.length} ${safeT('pdfImagesAdded', 'weitere Seite(n) hinzugefügt.')}`, 'success');
            } else {
                resetScanner();
                setPageImages(newImgs);
                setPreferVisualMode(true);
                setDocDiagnostics({
                    sourceType: 'image',
                    numPages: newImgs.length,
                    charCount: 0,
                    formFieldCount: 0,
                    corruptedCount: 0,
                    corruptedRatio: 0,
                    qualityLabel: 'image_only',
                    isTooShort: false,
                    isCmapCorrupted: false,
                    renderedImageCount: newImgs.length,
                    hasUsableText: false
                });
            }
        } catch (err) {
            console.error('Bild-Ladefehler:', err);
            setError(`${safeT('pdfImageLoadErr', 'Fehler beim Laden der Bilddatei(en)')}: ${err?.message || err}`);
        } finally {
            setIsLoading(false);
            setProcessingStatus('');
        }
    }, [pageImages]);

    const handleFileUpload = async (e, appendImages = false) => {
        const files = e.target.files ? Array.from(e.target.files) : [];
        // Reset input value so selecting the exact same file again triggers onChange
        if (e.target) e.target.value = '';
        if (files.length === 0) return;
        await handleIncomingFiles(files, appendImages);
    };

    const handlePasswordSubmit = async (e) => {
        if (e) e.preventDefault();
        if (!pendingProtectedPdf || !pdfPasswordInput) return;
        await processPdfBytes(pendingProtectedPdf.bytes, pendingProtectedPdf.fileName, pdfPasswordInput, false);
    };

    const handleSwitchPdfToVisualMode = async () => {
        if (pageImages.length > 0) {
            setPreferVisualMode(true);
            return;
        }
        if (rawPdfBytes) {
            await processPdfBytes(rawPdfBytes, rawPdfName, pdfPasswordInput, true);
        }
    };

    const handleRemovePageImage = (idxToRemove) => {
        setPageImages((prev) => {
            const next = prev.filter((_, idx) => idx !== idxToRemove).map((p, i) => ({ ...p, pageNum: i + 1 }));
            if (next.length === 0 && !extractedText) {
                setDocDiagnostics(null);
                setPreferVisualMode(false);
            } else {
                setDocDiagnostics((d) => d ? { ...d, renderedImageCount: next.length, numPages: next.length } : d);
            }
            return next;
        });
    };

    // Drag & Drop handlers
    const handleDragEnter = (e) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragActive(true);
    };

    const handleDragOver = (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!isDragActive) setIsDragActive(true);
    };

    const handleDragLeave = (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (e.currentTarget.contains(e.relatedTarget)) return;
        setIsDragActive(false);
    };

    const handleDrop = async (e) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragActive(false);
        const droppedFiles = e.dataTransfer?.files;
        if (droppedFiles && droppedFiles.length > 0) {
            const append = pageImages.length > 0 && !Array.from(droppedFiles).some(isSupportedPdfFile);
            await handleIncomingFiles(droppedFiles, append);
        }
    };

    // Clipboard Paste (Ctrl+V / Cmd+V) for Screenshots
    useEffect(() => {
        const onWindowPaste = (e) => {
            if (isLoading || isLlmProcessing || isReviewingText || isBlackoutMode) return;
            const activeTag = document.activeElement?.tagName?.toLowerCase();
            if (activeTag === 'input' || activeTag === 'textarea' || activeTag === 'select') return;

            const items = e.clipboardData?.items;
            if (!items) return;
            const pastedImages = [];
            for (let i = 0; i < items.length; i++) {
                const it = items[i];
                if (it.kind === 'file' && String(it.type || '').startsWith('image/')) {
                    const f = it.getAsFile();
                    if (f) pastedImages.push(f);
                }
            }
            if (pastedImages.length > 0) {
                e.preventDefault();
                const append = pageImages.length > 0;
                handleIncomingFiles(pastedImages, append);
                notify(safeT('pdfClipboardPasted', 'Screenshot aus Zwischenablage übernommen.'), 'success');
            }
        };

        window.addEventListener('paste', onWindowPaste);
        return () => window.removeEventListener('paste', onWindowPaste);
    }, [isLoading, isLlmProcessing, isReviewingText, isBlackoutMode, pageImages.length, handleIncomingFiles]);

    // ========================================================================
    // WEG A: LOCAL BROWSER OCR (Tesseract.js) -> PII SCRUBBER -> TEXT LLM
    // ========================================================================

    const handleRunLocalOcr = async () => {
        if (pageImages.length === 0) return;
        setIsLoading(true);
        setError('');
        setProcessingStatus(safeT('pdfOcrStarting', 'Starte lokales Browser-OCR (Tesseract.js)...'));

        try {
            const { fullText, pagesArray } = await runLocalTesseractOcr(pageImages, (msg) => setProcessingStatus(msg));
            if (!fullText || fullText.trim().length < 15) {
                setError(safeT('pdfOcrEmpty', 'Lokales OCR konnte kaum Text erkennen. Versuche Weg B (Direkte Vision-KI) oder einen schärferen Screenshot.'));
                return;
            }
            const autoDetected = detectDocumentProfileLocal(fullText);
            setDetectedProfile(autoDetected);
            setExtractedPages(pagesArray);
            setExtractedText(fullText);
            setPreferVisualMode(false);
            setDocDiagnostics((prev) => ({
                ...(prev || {}),
                charCount: fullText.replace(/\s+/g, '').length,
                qualityLabel: 'ocr_ok',
                isTooShort: false,
                isCmapCorrupted: false,
                hasUsableText: true
            }));
            notify(safeT('pdfOcrDone', 'Lokales OCR abgeschlossen. Text bereit zur Datenschutz-Prüfung & Analyse.'), 'success');
        } catch (err) {
            console.error('OCR Fehler:', err);
            setError(`${safeT('pdfOcrError', 'Lokales OCR fehlgeschlagen')}: ${err?.message || err}`);
        } finally {
            setIsLoading(false);
            setProcessingStatus('');
        }
    };

    // ========================================================================
    // WEG B: DIRECT VISION AI (WITH MANDATORY VISUAL BLACKOUT FOR CLOUD)
    // ========================================================================

    const handleStartVisionFlow = (forceBlackout = false) => {
        if (pageImages.length === 0) return;
        if (isCloudModelFn(selectedModel) || forceBlackout) {
            setIsBlackoutMode(true);
        } else {
            executeVisionAnalysis(pageImages);
        }
    };

    const normalizeExtractedTx = (tx) => {
        const rawType = String(tx.type || '').trim();
        let normalizedType = availableTypes.find(tKey => tKey.toLowerCase() === rawType.toLowerCase());
        if (!normalizedType) {
            const lower = rawType.toLowerCase();
            if (lower.includes('zins')) normalizedType = 'Zinszahlung';
            else if (lower.includes('div')) normalizedType = 'Dividende';
            else if (lower.includes('kauf') || lower.includes('buy')) normalizedType = 'Kauf';
            else if (lower.includes('verkauf') || lower.includes('sell')) normalizedType = 'Verkauf';
            else if (lower.includes('geb') || lower.includes('fee') || lower.includes('kosten')) normalizedType = 'Gebühr';
            else if (lower.includes('wert') || lower.includes('perf') || lower.includes('reval')) normalizedType = 'Wertanpassung';
            else if (lower.includes('amort') || lower.includes('abzahl')) normalizedType = 'Abzahlung';
            else if (lower.includes('split')) normalizedType = 'Split';
            else if (lower.includes('umbuch') || lower.includes('transfer')) normalizedType = 'Umbuchung';
            else if (lower.includes('ein') || lower.includes('gutschrift') || lower.includes('deposit')) normalizedType = 'Einzahlung';
            else normalizedType = 'Auszahlung';
        }

        const allowedCats = activeBookingCategories[normalizedType] || ['Sonstiges'];
        const matchedCat = allowedCats.find(c => c.toLowerCase() === String(tx.category || '').toLowerCase()) || tx.category || allowedCats[0] || 'Sonstiges';
        const amt = normalizedType === 'Wertanpassung' ? parseSignedAmountSafe(tx.amount) : parseAmountSafe(tx.amount);

        return {
            date: normalizeIsoDate(tx.date),
            amount: amt,
            vendor: String(tx.vendor || '').replace(/\*\*/g, '').trim(),
            type: normalizedType,
            category: matchedCat,
            shares: parseOptionalNumber(tx.shares),
            price: parseOptionalNumber(tx.price),
            exchangeRate: parseOptionalNumber(tx.exchangeRate),
            sourceAssetId: '',
            isApplied: false
        };
    };

    const applyParsedPensionJson = (jsonResult) => {
        const ps = jsonResult?.pensionSummary || {};
        const annualP = parseOptionalNumber(ps.projectedAnnualPension);
        const monthlyP = parseOptionalNumber(ps.projectedMonthlyPension);
        const resolvedAnnualPension = annualP !== null ? annualP : (monthlyP !== null ? Number((monthlyP * 12).toFixed(2)) : null);
        const resolvedMonthlyPension = monthlyP !== null ? monthlyP : (annualP !== null ? Number((annualP / 12).toFixed(2)) : null);

        const normalizedSummary = {
            ...EMPTY_PENSION_DATA,
            asOfDate: normalizeIsoDate(ps.asOfDate),
            planType: ps.planType || (effectiveProfile === 'pension_3a' ? 'pillar_3a' : 'obligatory_extra'),
            currency: (ps.currency && /^[A-Z]{3}$/.test(String(ps.currency).trim().toUpperCase())) ? String(ps.currency).trim().toUpperCase() : baseCurrency,
            totalCapital: parseAmountSafe(ps.totalCapital),
            mandatoryBvgCapital: parseOptionalNumber(ps.mandatoryBvgCapital),
            extraMandatoryCapital: parseOptionalNumber(ps.extraMandatoryCapital),
            additionalAccountsCapital: parseOptionalNumber(ps.additionalAccountsCapital),
            maxBuyInPotential: parseOptionalNumber(ps.maxBuyInPotential),
            wefWithdrawalAmount: parseOptionalNumber(ps.wefWithdrawalAmount),
            projectedCapitalAtRetirement: parseOptionalNumber(ps.projectedCapitalAtRetirement),
            projectedAnnualPension: resolvedAnnualPension,
            projectedMonthlyPension: resolvedMonthlyPension,
            conversionRatePct: parseOptionalNumber(ps.conversionRatePct),
            interestRatePct: parseOptionalNumber(ps.interestRatePct),
            retirementAge: parseOptionalNumber(ps.retirementAge) || 65,
            annualEmployeeContribution: parseOptionalNumber(ps.annualEmployeeContribution),
            annualEmployerContribution: parseOptionalNumber(ps.annualEmployerContribution),
            insuredSalary: parseOptionalNumber(ps.insuredSalary),
            extractionNotes: String(ps.extractionNotes || '').trim(),
            warnings: Array.isArray(ps.warnings) ? ps.warnings.map(w => String(w)) : []
        };

        if (normalizedSummary.mandatoryBvgCapital !== null && normalizedSummary.totalCapital > 0 && normalizedSummary.mandatoryBvgCapital > normalizedSummary.totalCapital * 1.01) {
            normalizedSummary.warnings.push(
                safeT('pdfWarnBvgExceedsTotal', 'Hinweis: Das erkannte BVG-Obligatorium ist höher als das Gesamtguthaben – bitte Zahlen gegen den Originalausweis prüfen.')
            );
        }

        const mappedTxs = Array.isArray(jsonResult?.transactions)
            ? jsonResult.transactions
                .map(normalizeExtractedTx)
                .filter(tx => (tx.type === 'Wertanpassung' ? Math.abs(tx.amount) > 0 : tx.amount > 0))
            : [];

        setPensionData(normalizedSummary);
        setApplyBalanceFlag(normalizedSummary.totalCapital > 0);
        setApplyPensionProfileFlag(true);
        setApplyInterestRateFlag(normalizedSummary.interestRatePct !== null && normalizedSummary.interestRatePct > 0);
        setCreateBuyInScenarioFlag(false);
        setBuyInScenarioAmount(normalizedSummary.maxBuyInPotential ? String(Math.round(normalizedSummary.maxBuyInPotential)) : '');
        setTransactions(mappedTxs);

        if (normalizedSummary.totalCapital <= 0 && mappedTxs.length === 0) {
            setError(safeT('pdfNoPensionDataFound', 'Es konnten weder ein Altersguthaben noch Buchungen erkannt werden. Prüfe das Dokument-Profil oder das Dokument.'));
        }
    };

    const executeVisionAnalysis = async (imagesToSend) => {
        setIsBlackoutMode(false);
        setIsLlmProcessing(true);
        setError('');
        setPensionData(null);
        setPensionPackageApplied(false);
        setAnalyzedVisionPages(imagesToSend);

        const apiKeys = data?.settings?.aiApiKeys || {};
        // Default to pension_pk if profile is 'auto' and we have no text heuristic yet? Keep effectiveProfile.
        const targetProfile = effectiveProfile;

        try {
            if (isPensionProfile) {
                const batch = imagesToSend.slice(0, 8);
                setProcessingStatus(`${safeT('pdfStatusVisionPension', 'Vision-KI analysiert Vorsorge-/PK-Seiten mit')} ${selectedModel}...`);
                const systemPrompt = buildPensionSystemPrompt(targetProfile, activeBookingCategories, baseCurrency, true);
                const rawContent = await callSelectedModel({
                    modelId: selectedModel,
                    apiKeys,
                    systemPrompt,
                    userContent: `Analyze the attached ${batch.length} page image(s) of this pension/retirement statement and extract all pensionSummary metrics and executed transactions as valid JSON.`,
                    images: batch,
                    safeT
                });
                const jsonResult = parseJsonFromLlm(rawContent, safeT);
                applyParsedPensionJson(jsonResult);
            } else if (targetProfile === 'securities' && imagesToSend.length <= 4) {
                setProcessingStatus(`${safeT('pdfStatusVisionSec', 'Vision-KI analysiert Wertschriftenbeleg mit')} ${selectedModel}...`);
                const systemPrompt = buildStandardSystemPrompt('securities', activeBookingCategories, baseCurrency, true);
                const rawContent = await callSelectedModel({
                    modelId: selectedModel,
                    apiKeys,
                    systemPrompt,
                    userContent: `Analyze the attached ${imagesToSend.length} page image(s) of this securities/dividend document and extract all transactions as valid JSON.`,
                    images: imagesToSend,
                    safeT
                });
                const jsonResult = parseJsonFromLlm(rawContent, safeT);
                const mappedTxs = Array.isArray(jsonResult.transactions)
                    ? jsonResult.transactions
                        .map(normalizeExtractedTx)
                        .filter(tx => (tx.type === 'Wertanpassung' ? Math.abs(tx.amount) > 0 : tx.amount > 0))
                    : [];
                setTransactions(mappedTxs);
                if (mappedTxs.length === 0) {
                    setError(safeT('pdfNoTransactionsFound', 'Die Vision-KI konnte auf den Seiten keine Buchungen erkennen.'));
                }
            } else {
                const systemPrompt = buildStandardSystemPrompt(targetProfile, activeBookingCategories, baseCurrency, true);
                let allTransactions = [];
                let hadPageError = false;

                for (let i = 0; i < imagesToSend.length; i++) {
                    setProcessingStatus(`${safeT('pdfStatusVisionPage', 'Vision-KI analysiert Seite')} ${i + 1} ${safeT('pdfStatusOf', 'von')} ${imagesToSend.length} ${safeT('pdfStatusWith', 'mit')} ${selectedModel}...`);
                    try {
                        const rawContent = await callSelectedModel({
                            modelId: selectedModel,
                            apiKeys,
                            systemPrompt,
                            userContent: `Analyze page ${i + 1} of ${imagesToSend.length} and extract all financial transactions as valid JSON.`,
                            images: [imagesToSend[i]],
                            safeT
                        });
                        const jsonResult = parseJsonFromLlm(rawContent, safeT);
                        if (Array.isArray(jsonResult.transactions) && jsonResult.transactions.length > 0) {
                            const mappedTxs = jsonResult.transactions
                                .map(normalizeExtractedTx)
                                .filter(tx => (tx.type === 'Wertanpassung' ? Math.abs(tx.amount) > 0 : tx.amount > 0));
                            allTransactions = [...allTransactions, ...mappedTxs];
                            setTransactions(allTransactions);
                        }
                    } catch (err) {
                        console.error(`Vision Fehler bei Seite ${i + 1}:`, err);
                        hadPageError = true;
                        setError(`${safeT('pdfErrModelPage', 'Fehler bei Modell')} ${selectedModel} ${safeT('pdfErrOnPage', 'auf Seite')} ${i + 1}: ${err.message}`);
                        break;
                    }
                }

                if (allTransactions.length === 0 && !hadPageError) {
                    setError(safeT('pdfNoTransactionsFound', 'Die Vision-KI konnte auf den Seiten keine Buchungen erkennen.'));
                }
            }
        } catch (err) {
            console.error('Vision Analyse Fehler:', err);
            setError(`${safeT('pdfErrModelPage', 'Fehler bei Modell')} ${selectedModel}: ${err.message}`);
        } finally {
            setProcessingStatus('');
            setIsLlmProcessing(false);
        }
    };

    // ========================================================================
    // TEXT LLM ANALYSIS (WITH CLOUD PII REVIEW)
    // ========================================================================

    const prepareAnalysis = () => {
        if (!extractedPages || extractedPages.length === 0) return;

        if (isCloudModelFn(selectedModel)) {
            const preparedPages = [];
            const dicts = [];
            const totalStats = {};
            extractedPages.forEach(page => {
                const { safeText, dict, stats } = sanitizePdfText(page, data, safeT);
                preparedPages.push(safeText);
                dicts.push(dict);
                Object.entries(stats).forEach(([k, v]) => {
                    totalStats[k] = (totalStats[k] || 0) + v;
                });
            });
            setSanitizedPagesReview(preparedPages);
            setActiveDicts(dicts);
            setSanitizationStats(totalStats);
            setIsReviewingText(true);
        } else {
            executeLLMAnalysis(extractedPages, Array(extractedPages.length).fill({}));
        }
    };

    const executeLLMAnalysis = async (pagesToProcess, dictsForPages) => {
        setIsReviewingText(false);
        setIsLlmProcessing(true);
        setError('');
        setPensionData(null);
        setPensionPackageApplied(false);
        setAnalyzedVisionPages([]);

        const isCloudModel = isCloudModelFn(selectedModel);
        const mergedDict = Object.assign({}, ...(dictsForPages || []));
        const apiKeys = data?.settings?.aiApiKeys || {};

        try {
            if (isPensionProfile) {
                const nonEmptyPages = pagesToProcess
                    .map((p, idx) => ({ idx: idx + 1, text: String(p || '').trim() }))
                    .filter(p => p.text.length >= 20);

                const combinedDoc = nonEmptyPages
                    .slice(0, 8)
                    .map(p => `=== SEITE ${p.idx} ===\n${p.text}`)
                    .join('\n\n')
                    .slice(0, 45000);

                setProcessingStatus(`${safeT('pdfStatusAnalyzePension', 'Analysiere Vorsorge-/PK-Dokument im Gesamtkontext mit')} ${selectedModel}...`);

                const systemPrompt = buildPensionSystemPrompt(effectiveProfile, activeBookingCategories, baseCurrency, false);
                let rawContent = await callSelectedModel({
                    modelId: selectedModel,
                    apiKeys,
                    systemPrompt,
                    userContent: 'Document text:\n\n' + combinedDoc,
                    safeT
                });

                if (isCloudModel) rawContent = desanitizeText(rawContent, mergedDict);

                const jsonResult = parseJsonFromLlm(rawContent, safeT);
                applyParsedPensionJson(jsonResult);
            } else if (effectiveProfile === 'securities' && pagesToProcess.length <= 4) {
                const combinedSec = pagesToProcess
                    .map((p, idx) => `=== SEITE ${idx + 1} ===\n${p}`)
                    .join('\n\n')
                    .slice(0, 35000);

                setProcessingStatus(`${safeT('pdfStatusAnalyzeSecurities', 'Analysiere Wertschriftenbeleg mit')} ${selectedModel}...`);
                const systemPrompt = buildStandardSystemPrompt('securities', activeBookingCategories, baseCurrency, false);
                let rawContent = await callSelectedModel({
                    modelId: selectedModel,
                    apiKeys,
                    systemPrompt,
                    userContent: 'Securities/Dividend document:\n\n' + combinedSec,
                    safeT
                });
                if (isCloudModel) rawContent = desanitizeText(rawContent, mergedDict);
                const jsonResult = parseJsonFromLlm(rawContent, safeT);
                const mappedTxs = Array.isArray(jsonResult.transactions)
                    ? jsonResult.transactions
                        .map(normalizeExtractedTx)
                        .filter(tx => (tx.type === 'Wertanpassung' ? Math.abs(tx.amount) > 0 : tx.amount > 0))
                    : [];
                setTransactions(mappedTxs);
                if (mappedTxs.length === 0) {
                    setError(safeT('pdfNoTransactionsFound', 'Die KI konnte auf den gelesenen Seiten keine Buchungen erkennen.'));
                }
            } else {
                const systemPrompt = buildStandardSystemPrompt(effectiveProfile, activeBookingCategories, baseCurrency, false);
                let allTransactions = [];
                let hadPageError = false;

                for (let i = 0; i < pagesToProcess.length; i++) {
                    const pageText = pagesToProcess[i];
                    const dict = dictsForPages[i] || {};
                    if (pageText.trim().length < 30) continue;

                    setProcessingStatus(`${safeT('pdfStatusAnalyzePage', 'Analysiere Seite')} ${i + 1} ${safeT('pdfStatusOf', 'von')} ${pagesToProcess.length} ${safeT('pdfStatusWith', 'mit')} ${selectedModel}...`);

                    try {
                        let rawContent = await callSelectedModel({
                            modelId: selectedModel,
                            apiKeys,
                            systemPrompt,
                            userContent: 'Page text:\n\n' + pageText,
                            safeT
                        });
                        if (isCloudModel) rawContent = desanitizeText(rawContent, dict);
                        const jsonResult = parseJsonFromLlm(rawContent, safeT);
                        if (Array.isArray(jsonResult.transactions) && jsonResult.transactions.length > 0) {
                            const mappedTxs = jsonResult.transactions
                                .map(normalizeExtractedTx)
                                .filter(tx => (tx.type === 'Wertanpassung' ? Math.abs(tx.amount) > 0 : tx.amount > 0));
                            allTransactions = [...allTransactions, ...mappedTxs];
                            setTransactions(allTransactions);
                        }
                    } catch (err) {
                        console.error(`Fehler bei Seite ${i + 1}:`, err);
                        hadPageError = true;
                        setError(`${safeT('pdfErrModelPage', 'Fehler bei Modell')} ${selectedModel} ${safeT('pdfErrOnPage', 'auf Seite')} ${i + 1}: ${err.message}`);
                        break;
                    }
                }

                if (allTransactions.length === 0 && !hadPageError) {
                    setError(safeT('pdfNoTransactionsFound', 'Die KI konnte auf den gelesenen Seiten keine Buchungen erkennen.'));
                }
            }
        } catch (err) {
            console.error('PDF Analyse Fehler:', err);
            setError(`${safeT('pdfErrModelPage', 'Fehler bei Modell')} ${selectedModel}: ${err.message}`);
        } finally {
            setProcessingStatus('');
            setIsLlmProcessing(false);
        }
    };

    // ========================================================================
    // BOOKING & PENSION PERSISTENCE
    // ========================================================================

    const handleTransactionChange = (index, field, value) => {
        setTransactions(prev => {
            const updatedTxs = [...prev];
            updatedTxs[index] = { ...updatedTxs[index], [field]: value };
            if (field === 'type') {
                const cats = activeBookingCategories[value] || ['Sonstiges'];
                updatedTxs[index].category = cats[0] || '';
            }
            return updatedTxs;
        });
    };

    const handlePensionFieldChange = (field, value) => {
        setPensionData(prev => ({ ...(prev || EMPTY_PENSION_DATA), [field]: value }));
    };

    const handleRemoveTransaction = (index) => {
        setTransactions(prev => prev.filter((_, i) => i !== index));
    };

    const handleAddManualTransaction = () => {
        setTransactions(prev => [
            ...prev,
            {
                date: pensionData?.asOfDate || getLocalTodayStr(),
                amount: 0,
                vendor: '',
                type: isPensionProfile ? 'Einzahlung' : 'Auszahlung',
                category: isPensionProfile ? 'Sparbeitrag Arbeitnehmer' : 'Sonstiges',
                shares: null,
                price: null,
                exchangeRate: null,
                sourceAssetId: '',
                isApplied: false
            }
        ]);
    };

    const refreshSelectedNodeFromBanks = (newBanks) => {
        if (!selectedNode || !setSelectedNode) return;
        const findNode = (nodes) => {
            for (let i = 0; i < (nodes || []).length; i++) {
                if (nodes[i].id === selectedNode.id) return nodes[i];
                if (nodes[i].children) {
                    const r = findNode(nodes[i].children);
                    if (r) return r;
                }
            }
            return null;
        };
        const refreshed = findNode(newBanks);
        if (refreshed) setSelectedNode(refreshed);
    };

    const saveBookingsToAsset = (txsToSave) => {
        if (!selectedAssetId) {
            notify(safeT('pdfAlertSelectTarget', 'Bitte wähle zuerst oben das Zielkonto aus.'), 'warning');
            return false;
        }

        const targetAsset = allAssetsFlat.find(a => a.id === selectedAssetId);
        const mainAssetName = targetAsset?.name || safeT('labelPaymentAccount', 'Zahlungskonto');
        const isTargetForeign = targetAsset?.currency && targetAsset.currency !== baseCurrency;
        const targetFxRate = isTargetForeign ? (parseFloat(String(targetAsset.exchangeRate || 1).replace(',', '.')) || 1) : 1;

        const accountUpdates = {};
        accountUpdates[selectedAssetId] = [];

        txsToSave.forEach((tx, idx) => {
            const cleanType = tx.type || 'Auszahlung';
            const cleanAmt = cleanType === 'Wertanpassung' ? parseSignedAmountSafe(tx.amount) : parseAmountSafe(tx.amount);
            const cleanDate = normalizeIsoDate(tx.date);
            const appliedFx = (tx.exchangeRate && Number(tx.exchangeRate) > 0) ? Number(tx.exchangeRate) : targetFxRate;

            if ((tx.category === 'Dividenden' || cleanType === 'Dividende') && tx.sourceAssetId) {
                const depotAsset = allAssetsFlat.find(a => a.id === tx.sourceAssetId);
                const depotName = depotAsset?.name || 'Depot';
                const isDepotForeign = depotAsset?.currency && depotAsset.currency !== baseCurrency;
                const depotFxRate = isDepotForeign ? (parseFloat(String(depotAsset.exchangeRate || 1).replace(',', '.')) || 1) : 1;

                accountUpdates[selectedAssetId].push({
                    id: makeUniqueBookingId(`m_${idx}`),
                    date: cleanDate,
                    type: cleanType === 'Dividende' ? 'Dividende' : (cleanType || 'Einzahlung'),
                    subCategory: `${safeT('Dividende', 'Dividende')} (${depotName})`,
                    comment: tx.vendor || '',
                    amount: Math.abs(cleanAmt),
                    bookingExchangeRate: appliedFx,
                    _timestamp: Date.now()
                });

                if (!accountUpdates[tx.sourceAssetId]) accountUpdates[tx.sourceAssetId] = [];
                accountUpdates[tx.sourceAssetId].push({
                    id: makeUniqueBookingId(`s_${idx}`),
                    date: cleanDate,
                    type: 'Auszahlung',
                    subCategory: `${safeT('transferOut', 'Umbuchung Ausgang')} (${mainAssetName})`,
                    comment: tx.vendor || '',
                    amount: Math.abs(cleanAmt),
                    bookingExchangeRate: depotFxRate,
                    _timestamp: Date.now()
                });
            } else {
                const bookingObj = {
                    id: makeUniqueBookingId(idx),
                    date: cleanDate,
                    type: cleanType,
                    subCategory: tx.category || 'Sonstiges',
                    comment: tx.vendor || '',
                    amount: cleanAmt,
                    bookingExchangeRate: appliedFx,
                    _timestamp: Date.now()
                };
                if (tx.shares !== null && tx.shares !== undefined && tx.shares !== '' && Number(tx.shares) > 0) {
                    bookingObj.shares = Number(tx.shares);
                }
                if (tx.price !== null && tx.price !== undefined && tx.price !== '' && Number(tx.price) > 0) {
                    bookingObj.price = Number(tx.price);
                }
                accountUpdates[selectedAssetId].push(bookingObj);
            }
        });

        const updateRecursive = (nodes) => (nodes || []).map(n => {
            const copy = { ...n };
            if (accountUpdates[copy.id]) {
                const existing = Array.isArray(copy.bookings) ? [...copy.bookings] : [];
                const maxOrderByDate = {};
                existing.forEach(b => {
                    const cur = Number(b.customOrder || 0);
                    if (b.date && (maxOrderByDate[b.date] === undefined || cur > maxOrderByDate[b.date])) {
                        maxOrderByDate[b.date] = cur;
                    }
                });
                const appended = accountUpdates[copy.id].map(b => {
                    const nextOrd = (maxOrderByDate[b.date] ?? -1) + 1;
                    maxOrderByDate[b.date] = nextOrd;
                    return { ...b, customOrder: nextOrd };
                });
                copy.bookings = [...existing, ...appended];
            }
            if (copy.children) copy.children = updateRecursive(copy.children);
            return copy;
        });

        const newBanks = updateRecursive(data.banks);
        updateTreeData({ banks: newBanks });
        if (selectedNode && accountUpdates[selectedNode.id]) {
            refreshSelectedNodeFromBanks(newBanks);
        }

        notify(`${txsToSave.length} ${safeT('msgImportSuccess', 'Buchung(en) übernommen.')}`, 'success');
        return true;
    };

    const applyPensionPackage = () => {
        if (!selectedAssetId) {
            notify(safeT('pdfAlertSelectTarget', 'Bitte wähle zuerst oben das Ziel-Vorsorgekonto aus.'), 'warning');
            return;
        }
        if (!pensionData) return;

        const targetAsset = allAssetsFlat.find(a => a.id === selectedAssetId);
        const isTargetForeign = targetAsset?.currency && targetAsset.currency !== baseCurrency;
        const targetFxRate = isTargetForeign ? (parseFloat(String(targetAsset.exchangeRate || 1).replace(',', '.')) || 1) : 1;

        const cleanDate = normalizeIsoDate(pensionData.asOfDate);
        const cleanCapital = parseAmountSafe(pensionData.totalCapital);
        const appliedActions = [];

        const cleanProfile = {
            asOfDate: cleanDate,
            planType: String(pensionData.planType || 'obligatory_extra'),
            currency: String(pensionData.currency || baseCurrency),
            totalCapital: cleanCapital,
            mandatoryBvgCapital: parseOptionalNumber(pensionData.mandatoryBvgCapital),
            extraMandatoryCapital: parseOptionalNumber(pensionData.extraMandatoryCapital),
            additionalAccountsCapital: parseOptionalNumber(pensionData.additionalAccountsCapital),
            maxBuyInPotential: parseOptionalNumber(pensionData.maxBuyInPotential),
            wefWithdrawalAmount: parseOptionalNumber(pensionData.wefWithdrawalAmount),
            projectedCapitalAtRetirement: parseOptionalNumber(pensionData.projectedCapitalAtRetirement),
            projectedAnnualPension: parseOptionalNumber(pensionData.projectedAnnualPension),
            projectedMonthlyPension: parseOptionalNumber(pensionData.projectedMonthlyPension),
            conversionRatePct: parseOptionalNumber(pensionData.conversionRatePct),
            interestRatePct: parseOptionalNumber(pensionData.interestRatePct),
            retirementAge: parseOptionalNumber(pensionData.retirementAge) || 65,
            annualEmployeeContribution: parseOptionalNumber(pensionData.annualEmployeeContribution),
            annualEmployerContribution: parseOptionalNumber(pensionData.annualEmployerContribution),
            insuredSalary: parseOptionalNumber(pensionData.insuredSalary),
            extractionNotes: String(pensionData.extractionNotes || '').slice(0, 400),
            updatedAt: new Date().toISOString()
        };

        const updateRecursive = (nodes) => (nodes || []).map(n => {
            const copy = { ...n };
            if (copy.id === selectedAssetId) {
                if (applyBalanceFlag && cleanCapital > 0) {
                    const existingBalances = Array.isArray(copy.balances) ? [...copy.balances] : [];
                    const conflictIdx = existingBalances.findIndex(b => b.date === cleanDate);
                    if (conflictIdx >= 0) {
                        if (balanceConflictMode === 'update') {
                            existingBalances[conflictIdx] = {
                                ...existingBalances[conflictIdx],
                                amount: cleanCapital,
                                bookingExchangeRate: targetFxRate
                            };
                            copy.balances = existingBalances;
                            appliedActions.push(`${safeT('pdfActionBalanceUpdated', 'Saldo aktualisiert')} (${cleanDate})`);
                        } else {
                            appliedActions.push(`${safeT('pdfActionBalanceSkipped', 'Saldo übersprungen')} (${cleanDate})`);
                        }
                    } else {
                        copy.balances = [
                            ...existingBalances,
                            {
                                id: makeUniqueBookingId('bal'),
                                date: cleanDate,
                                amount: cleanCapital,
                                bookingExchangeRate: targetFxRate
                            }
                        ];
                        appliedActions.push(`${safeT('balanceLabel', 'Saldo')} ${cleanCapital.toLocaleString('de-CH')} (${cleanDate})`);
                    }
                }

                if (applyPensionProfileFlag) {
                    copy.pensionProfile = cleanProfile;
                    appliedActions.push(safeT('pdfActionProfileSaved', 'PK-Kennzahlen gespeichert'));
                }

                if (applyInterestRateFlag && cleanProfile.interestRatePct !== null && cleanProfile.interestRatePct > 0) {
                    copy.interestRate = cleanProfile.interestRatePct;
                    appliedActions.push(`${safeT('propInterestRate', 'Zins')} ${cleanProfile.interestRatePct}%`);
                }
            }
            if (copy.children) copy.children = updateRecursive(copy.children);
            return copy;
        });

        const newBanks = updateRecursive(data.banks);
        const treePatch = { banks: newBanks };

        const buyInAmt = parseAmountSafe(buyInScenarioAmount);
        if (createBuyInScenarioFlag && buyInAmt > 0) {
            const newScenario = {
                id: makeUniqueBookingId('scen'),
                name: `${safeT('pdfBuyInScenarioName', 'Geplanter PK-Einkauf')} (${targetAsset?.name || '2. Säule'})`,
                date: normalizeIsoDate(buyInScenarioDate),
                impact: -Math.abs(buyInAmt)
            };
            treePatch.scenarios = [...(data.scenarios || []), newScenario];
            appliedActions.push(safeT('pdfActionScenarioAdded', 'Einkaufs-Szenario angelegt'));
        }

        if (appliedActions.length === 0) {
            notify(safeT('pdfNothingSelected', 'Bitte mindestens eine Übernahme-Option aktivieren.'), 'warning');
            return;
        }

        updateTreeData(treePatch);
        refreshSelectedNodeFromBanks(newBanks);
        setPensionPackageApplied(true);
        notify(`${safeT('pdfPensionSaved', 'Vorsorge-Daten übernommen')}: ${appliedActions.join(' • ')}`, 'success');
    };

    const applySingleTransaction = (index) => {
        const tx = transactions[index];
        if (!tx || tx.isApplied) return;
        if (saveBookingsToAsset([tx])) {
            setTransactions(prev => prev.map((row, i) => (i === index ? { ...row, isApplied: true } : row)));
        }
    };

    const applyAllTransactions = () => {
        const pendingTxs = transactions.filter(tx => !tx.isApplied);
        if (pendingTxs.length === 0) return;
        if (saveBookingsToAsset(pendingTxs)) {
            setTransactions(prev => prev.map(tx => ({ ...tx, isApplied: true })));
        }
    };

    const pendingCount = transactions.filter(tx => !tx.isApplied).length;
    const appliedCount = transactions.length - pendingCount;
    const hasResults = transactions.length > 0 || pensionData !== null;
    const hasLoadedInput = Boolean(extractedText) || pageImages.length > 0;
    const showVisualDecisionView = !isLoading && !isLlmProcessing && !isReviewingText && !isBlackoutMode && !hasResults && pageImages.length > 0 && (preferVisualMode || !extractedText);
    const showTextReadyView = !isLoading && !isLlmProcessing && !isReviewingText && !isBlackoutMode && !hasResults && Boolean(extractedText) && !showVisualDecisionView;
    const showUploadView = !isLoading && !isLlmProcessing && !isReviewingText && !isBlackoutMode && !hasResults && !hasLoadedInput;

    const PROFILE_OPTIONS = [
        { id: 'auto', label: safeT('pdfProfileAuto', 'Auto-Erkennung') },
        { id: 'pension_pk', label: safeT('pdfProfilePk', 'Pensionskasse (2. Säule / BVG)') },
        { id: 'pension_3a', label: safeT('pdfProfile3a', 'Vorsorge 3a / 3b Ausweis') },
        { id: 'transactions', label: safeT('pdfProfileTx', 'Konto- / Kreditkartenauszug') },
        { id: 'securities', label: safeT('pdfProfileSec', 'Wertschriften- / Dividendenbeleg') }
    ];

    const getProfileBadgeLabel = (prof) => {
        const found = PROFILE_OPTIONS.find(p => p.id === prof);
        return found ? found.label : prof;
    };

    const formatMoneyPreview = (val, cur) => {
        if (val === null || val === undefined || val === '') return '–';
        const n = Number(val);
        if (!isFinite(n)) return '–';
        if (typeof fCur === 'function') return fCur(n, cur || baseCurrency);
        return `${n.toLocaleString('de-CH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${cur || baseCurrency}`;
    };

    const modelSupportsVision = isLikelyVisionModel(selectedModel);

    return (
        <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-md flex items-center justify-center z-[100] p-2 sm:p-6 transition-all duration-300">
            <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl shadow-indigo-500/10 w-full max-w-7xl border border-slate-200/60 dark:border-slate-700/60 overflow-hidden flex flex-col h-[92vh] sm:h-[90vh]">

                {/* Header */}
                <div className="flex flex-wrap justify-between items-center gap-3 px-4 sm:px-6 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-gradient-to-r from-slate-50 to-white dark:from-slate-800/80 dark:to-slate-900 shrink-0">
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-blue-600 rounded-xl text-white shadow-sm">
                            <Icon name="FileText" size={20} />
                        </div>
                        <div>
                            <h3 className="font-black text-base sm:text-lg text-slate-900 dark:text-white tracking-tight leading-tight">
                                {safeT('pdfScannerTitle', 'KI Beleg- & Vorsorge-Extraktion')}
                            </h3>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 hidden sm:block">
                                {safeT('pdfScannerSubtitleExtended', 'PDF, Scans & Screenshots • PK-Ausweise (2. Säule), 3a/3b, Konto & Wertschriften mit Datenschutz-Filter')}
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-950 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800">
                            <Icon name="Layers" size={13} className="text-indigo-500 shrink-0" />
                            <select
                                value={docProfile}
                                onChange={(e) => setDocProfile(e.target.value)}
                                disabled={isLlmProcessing}
                                className="text-xs bg-transparent border-none outline-none font-bold text-slate-700 dark:text-slate-200 max-w-[190px] cursor-pointer focus:ring-0"
                                title={safeT('pdfSelectProfile', 'Dokumenttyp / Extraktionsprofil wählen')}
                            >
                                {PROFILE_OPTIONS.map(opt => (
                                    <option key={opt.id} value={opt.id} className="bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100">
                                        {opt.label}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="flex items-center gap-2 bg-slate-100 dark:bg-slate-950 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 shadow-inner">
                            <Icon name="Cpu" size={13} className={isCloudModelFn(selectedModel) ? 'text-amber-500 shrink-0' : 'text-emerald-500 shrink-0'} />
                            <select
                                value={selectedModel}
                                onChange={(e) => setSelectedModel(e.target.value)}
                                disabled={isLlmProcessing}
                                className="text-xs bg-transparent border-none outline-none font-bold text-slate-600 dark:text-slate-300 max-w-[210px] cursor-pointer focus:ring-0"
                                title={safeT('pdfSelectModel', 'KI-Modell auswählen')}
                            >
                                {availableModels.map(model => (
                                    <option key={model.id} value={model.id} className="bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100">
                                        {model.name}
                                    </option>
                                ))}
                            </select>
                            <button
                                type="button"
                                onClick={refreshModelsLive}
                                disabled={isRefreshingModels}
                                className="p-1 rounded-md text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-white dark:hover:bg-slate-800 transition-colors cursor-pointer"
                                title={safeT('pdfRefreshModelsLive', 'Aktuelle Modelle live von den APIs & Ollama abrufen')}
                            >
                                <Icon name="RefreshCw" size={13} className={isRefreshingModels ? 'animate-spin text-blue-500' : ''} />
                            </button>
                        </div>

                        <button onClick={() => setModalObj(null)} className="text-gray-400 hover:text-slate-800 dark:hover:text-white cursor-pointer p-1">
                            <Icon name="X" size={22} />
                        </button>
                    </div>
                </div>

                {/* Main Scrollable Content Area */}
                <div className="p-4 sm:p-6 overflow-y-auto flex-1 bg-slate-50/50 dark:bg-slate-900/50 flex flex-col gap-4">

                    {/* ============================================================
                        1. TOP BANNERS (ALWAYS VISIBLE ABOVE CONTENT — NEVER UNDER h-full)
                       ============================================================ */}

                    {/* A. ERROR BANNER */}
                    {error && (
                        <div className="p-4 bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-800/60 border-l-4 border-l-red-500 rounded-xl shadow-sm flex items-start justify-between gap-3 shrink-0">
                            <div className="flex items-start gap-3">
                                <Icon name="AlertTriangle" size={18} className="text-red-500 mt-0.5 shrink-0" />
                                <div>
                                    <h4 className="font-bold text-sm text-red-800 dark:text-red-400">{safeT('pdfErrorTitle', 'Verarbeitungsfehler')}</h4>
                                    <p className="text-xs sm:text-sm text-red-700 dark:text-red-300 mt-0.5 break-words">{error}</p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setError('')}
                                className="text-red-400 hover:text-red-700 dark:hover:text-red-200 p-1 cursor-pointer shrink-0"
                                title={safeT('btnClose', 'Schliessen')}
                            >
                                <Icon name="X" size={16} />
                            </button>
                        </div>
                    )}

                    {/* B. PASSWORD PROMPT BANNER FOR ENCRYPTED PDFS */}
                    {pendingProtectedPdf && (
                        <form
                            onSubmit={handlePasswordSubmit}
                            className="p-4 bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 rounded-2xl shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0"
                        >
                            <div className="flex items-start gap-3">
                                <div className="p-2 rounded-xl bg-amber-100 dark:bg-amber-900/50 text-amber-600 dark:text-amber-400 shrink-0">
                                    <Icon name="Lock" size={18} />
                                </div>
                                <div>
                                    <h4 className="font-bold text-sm text-amber-900 dark:text-amber-200">
                                        {safeT('pdfPasswordRequiredTitle', 'Passwortgeschütztes PDF erkannt')} ({pendingProtectedPdf.fileName})
                                    </h4>
                                    <p className="text-xs text-amber-800 dark:text-amber-300 mt-0.5">
                                        {pdfPasswordError || safeT('pdfPasswordRequiredDesc', 'Bitte gib das Passwort ein, um den PK-Ausweis / das PDF lokal im Browser zu entsperren.')}
                                    </p>
                                </div>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                                <input
                                    type="password"
                                    autoFocus
                                    value={pdfPasswordInput}
                                    onChange={(e) => setPdfPasswordInput(e.target.value)}
                                    placeholder={safeT('pdfPasswordPlaceholder', 'PDF-Passwort...')}
                                    className="px-3 py-2 text-xs rounded-xl bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-indigo-500 min-w-[180px]"
                                />
                                <button
                                    type="submit"
                                    disabled={!pdfPasswordInput || isLoading}
                                    className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
                                >
                                    {safeT('pdfBtnUnlock', 'Entsperren')}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => { setPendingProtectedPdf(null); setPdfPasswordInput(''); setPdfPasswordError(''); }}
                                    className="px-3 py-2 rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-blue-400 hover:text-blue-600 transition-colors cursor-pointer"
                                >
                                    {safeT('btnCancel', 'Abbrechen')}
                                </button>
                            </div>
                        </form>
                    )}

                    {/* C. DIAGNOSTICS BANNER */}
                    {docDiagnostics && !isLoading && (
                        <div className={`px-4 py-2.5 rounded-xl border text-xs flex flex-wrap items-center justify-between gap-2 shrink-0 ${
                            docDiagnostics.isCmapCorrupted || docDiagnostics.isTooShort
                                ? 'bg-amber-50/90 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800/60 text-amber-900 dark:text-amber-200'
                                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                        }`}>
                            <div className="flex flex-wrap items-center gap-2">
                                <span className="font-extrabold uppercase tracking-wider text-[10px] text-slate-400 flex items-center gap-1">
                                    <Icon name="Info" size={12} className="text-indigo-500" />
                                    {safeT('pdfDiagLabel', 'Diagnose')}:
                                </span>
                                <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 font-mono font-bold text-[11px]">
                                    {docDiagnostics.sourceType === 'image' ? 'Bild/Scan' : 'PDF'} • {docDiagnostics.numPages} S.
                                </span>
                                <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 font-mono text-[11px]">
                                    Text: <strong>{docDiagnostics.charCount}</strong> Zeichen
                                </span>
                                {docDiagnostics.formFieldCount > 0 && (
                                    <span className="px-2 py-0.5 rounded-md bg-teal-100 dark:bg-teal-900/40 text-teal-800 dark:text-teal-300 font-mono font-bold text-[11px]">
                                        AcroForm: {docDiagnostics.formFieldCount} Felder
                                    </span>
                                )}
                                <span className={`px-2 py-0.5 rounded-md font-mono font-bold text-[11px] ${
                                    docDiagnostics.qualityLabel === 'good' || docDiagnostics.qualityLabel === 'ocr_ok'
                                        ? 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-300'
                                        : docDiagnostics.qualityLabel === 'image_only'
                                            ? 'bg-blue-100 dark:bg-blue-900/40 text-blue-800 dark:text-blue-300'
                                            : 'bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-300'
                                }`}>
                                    CMap/Qualität: {
                                        docDiagnostics.qualityLabel === 'good' ? 'OK' :
                                        docDiagnostics.qualityLabel === 'ocr_ok' ? 'Browser-OCR OK' :
                                        docDiagnostics.qualityLabel === 'image_only' ? 'Direktbild' :
                                        docDiagnostics.qualityLabel === 'cmap_corrupted' ? `Beschädigt (${docDiagnostics.corruptedCount} ungültige Zeichen)` :
                                        'Kein / zu wenig Text'
                                    }
                                </span>
                                {docDiagnostics.renderedImageCount > 0 && (
                                    <span className="px-2 py-0.5 rounded-md bg-indigo-100 dark:bg-indigo-900/40 text-indigo-800 dark:text-indigo-300 font-mono font-bold text-[11px]">
                                        Seitenbilder: {docDiagnostics.renderedImageCount}
                                    </span>
                                )}
                            </div>
                            {!hasResults && !isReviewingText && !isBlackoutMode && (
                                <button
                                    type="button"
                                    onClick={resetScanner}
                                    className="text-[11px] font-bold text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-400 cursor-pointer"
                                >
                                    ↺ {safeT('pdfResetOtherFile', 'Andere Datei')}
                                </button>
                            )}
                        </div>
                    )}

                    {/* ============================================================
                        2. UPLOAD STATE (DRAG & DROP + MULTI-FILE + CLIPBOARD PASTE)
                       ============================================================ */}
                    {showUploadView && (
                        <div className="flex-1 flex flex-col items-center justify-center min-h-[340px] py-2 gap-5">
                            <label
                                onDragEnter={handleDragEnter}
                                onDragOver={handleDragOver}
                                onDragLeave={handleDragLeave}
                                onDrop={handleDrop}
                                className={`group cursor-pointer flex flex-col items-center justify-center w-full max-w-2xl p-8 sm:p-12 bg-white dark:bg-slate-900 border-2 border-dashed rounded-3xl transition-all duration-200 shadow-sm hover:shadow-xl ${
                                    isDragActive
                                        ? 'border-indigo-500 bg-indigo-50/80 dark:bg-indigo-900/25 scale-[1.01]'
                                        : 'border-indigo-200 dark:border-indigo-500/30 hover:border-indigo-500 dark:hover:border-indigo-400 hover:bg-indigo-50/50 dark:hover:bg-indigo-900/10'
                                }`}
                            >
                                <div className={`w-20 h-20 mb-5 rounded-full bg-indigo-100 dark:bg-indigo-500/20 flex items-center justify-center transition-all duration-300 ${isDragActive ? 'scale-110' : 'group-hover:scale-110'}`}>
                                    <Icon name="Upload" size={34} className="text-blue-600 dark:text-blue-400" />
                                </div>
                                <span className="font-extrabold text-slate-700 dark:text-slate-200 text-xl sm:text-2xl mb-2 text-center">
                                    {isDragActive
                                        ? safeT('pdfDropNow', 'Datei(en) jetzt loslassen')
                                        : safeT('pdfUploadBoxExtended', 'PDF oder Bilder/Screenshots hier ablegen')}
                                </span>
                                <span className="text-slate-500 dark:text-slate-400 text-sm font-medium text-center max-w-lg">
                                    {safeT('pdfUploadSubExtended', 'Pensionskassenausweise (BVG/1e/Freizügigkeit), Säule 3a/3b, Konto-, Kreditkarten- oder Wertschriftenbelege')}
                                </span>
                                <span className="mt-2 text-xs text-blue-600 dark:text-blue-400 font-bold">
                                    {safeT('pdfUploadFormatsHint', 'PDF (inkl. AcroForm & Passwort), PNG, JPG, WebP, BMP • mehrere Seitenbilder oder Ctrl+V / Cmd+V')}
                                </span>
                                <div className="mt-5 flex flex-wrap justify-center gap-2 text-[11px] font-bold">
                                    <span className="px-2.5 py-1 rounded-full bg-teal-50 dark:bg-teal-900/30 text-teal-700 dark:text-teal-300 border border-teal-200/70 dark:border-teal-800">
                                        {safeT('pdfBadgePk', 'PK / 2. Säule')}
                                    </span>
                                    <span className="px-2.5 py-1 rounded-full bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 border border-indigo-200/70 dark:border-indigo-800">
                                        {safeT('pdfBadge3a', 'Säule 3a / 3b')}
                                    </span>
                                    <span className="px-2.5 py-1 rounded-full bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 border border-blue-200/70 dark:border-blue-800">
                                        {safeT('pdfBadgeBankCard', 'Konto & Karte')}
                                    </span>
                                    <span className="px-2.5 py-1 rounded-full bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 border border-amber-200/70 dark:border-amber-800">
                                        {safeT('pdfBadgeSecDiv', 'Wertschriften & Dividenden')}
                                    </span>
                                </div>
                                <input
                                    type="file"
                                    multiple
                                    accept=".pdf,application/pdf,.png,.jpg,.jpeg,.webp,.bmp,image/png,image/jpeg,image/webp,image/bmp"
                                    className="hidden"
                                    onChange={(e) => handleFileUpload(e, false)}
                                />
                            </label>

                            <div className="max-w-2xl w-full p-3.5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/50 flex items-start gap-3 text-xs text-emerald-900 dark:text-emerald-200">
                                <Icon name="ShieldCheck" size={18} className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                                <div>
                                    <span className="font-bold">{safeT('pdfPrivacyGuaranteeTitle', 'Datenschutz-Schutzschicht aktiv:')}</span>{' '}
                                    {safeT('pdfPrivacyGuaranteeDescExtended', 'PDFs & Bilder werden 100% lokal im Browser verarbeitet. Bei Cloud-Textmodellen werden AHV, Name, Geburtsdatum, Policen-Nr., Arbeitgeber und IBAN automatisch geschwärzt; bei Cloud-Vision kannst du vorher interaktive schwarze Balken direkt ins Bild einbrennen. Für 100% Offline-Betrieb: lokales OCR + Ollama nutzen.')}
                                </div>
                            </div>
                        </div>
                    )}

                    {/* ============================================================
                        3. LOADING STATE
                       ============================================================ */}
                    {(isLoading || isLlmProcessing) && (
                        <div className="flex-1 flex flex-col items-center justify-center min-h-[340px] space-y-6">
                            <div className="relative">
                                <div className="absolute inset-0 bg-indigo-400 rounded-full blur-xl opacity-20 animate-pulse"></div>
                                <div className="w-24 h-24 bg-white dark:bg-slate-800 rounded-2xl shadow-xl flex items-center justify-center relative z-10 border border-slate-100 dark:border-slate-700">
                                    <Icon name={isLoading ? 'FileText' : 'Sparkles'} size={40} className={isLoading ? 'text-blue-500 animate-pulse' : 'text-purple-500 animate-pulse'} />
                                </div>
                            </div>
                            <div className="text-center space-y-2 max-w-md">
                                <h4 className="text-xl font-bold text-slate-800 dark:text-slate-100">
                                    {isLoading ? safeT('pdfLoading', 'Verarbeite Dokument lokal...') : safeT('pdfAiAnalyzing', 'KI analysiert Dokument...')}
                                </h4>
                                <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
                                    {processingStatus || safeT('pdfWaitMsg', 'Dies kann je nach Modell einen Moment dauern.')}
                                </p>
                            </div>
                            <div className="w-64 h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                                <div className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 w-1/2 animate-progress-indeterminate rounded-full"></div>
                            </div>
                        </div>
                    )}

                    {/* ============================================================
                        4. VISUAL BLACKOUT CANVAS (BEFORE CLOUD VISION / OPTIONAL LOCAL)
                       ============================================================ */}
                    {isBlackoutMode && !isLoading && !isLlmProcessing && (
                        <VisualBlackoutCanvas
                            pages={pageImages}
                            selectedModel={selectedModel}
                            isCloudModel={isCloudModelFn(selectedModel)}
                            onCancel={() => setIsBlackoutMode(false)}
                            onConfirm={(redactedPages) => executeVisionAnalysis(redactedPages)}
                            safeT={safeT}
                        />
                    )}

                    {/* ============================================================
                        5. VISUAL DECISION VIEW (WEG A: LOCAL OCR vs WEG B: VISION AI)
                       ============================================================ */}
                    {showVisualDecisionView && (
                        <div className="max-w-5xl mx-auto w-full space-y-4">
                            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-6 shadow-md space-y-5">
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                    <div>
                                        <h3 className="text-lg sm:text-xl font-extrabold text-slate-800 dark:text-slate-100">
                                            {docDiagnostics?.sourceType === 'image'
                                                ? `${safeT('pdfImagesReadyTitle', 'Seitenbilder bereit')} (${pageImages.length})`
                                                : safeT('pdfFallbackVisualTitle', 'PDF-Seiten als hochauflösende Bilder gerendert (2.0×)')}
                                        </h3>
                                        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                                            {docDiagnostics?.isCmapCorrupted
                                                ? safeT('pdfFallbackCmapReason', 'Das PDF enthält beschädigte Schrift-Tabellen (CMap/PUA-Zeichen) — typisch für manche PK-/Bank-Generatoren. Wähle Weg A (lokales Browser-OCR) oder Weg B (direkte Vision-KI).')
                                                : docDiagnostics?.isTooShort
                                                    ? safeT('pdfFallbackEmptyReason', 'Das PDF enthält keinen auslesbaren Fliesstext (Scan oder vektorisierte Schriften). Alle Seiten wurden automatisch als Bild gerendert.')
                                                    : safeT('pdfVisualChoosePath', 'Wähle zwischen 100% lokalem Browser-OCR (ideal für reine Text-Modelle) oder direkter Vision-KI (ideal für komplexe PK-Tabellen).')}
                                        </p>
                                    </div>

                                    {docDiagnostics?.sourceType === 'image' && (
                                        <label className="px-3.5 py-2 rounded-xl border border-indigo-200 dark:border-indigo-700 bg-indigo-50 dark:bg-indigo-950/40 text-xs font-bold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 cursor-pointer flex items-center gap-1.5">
                                            <Icon name="Plus" size={14} /> {safeT('pdfAddMoreImages', 'Weitere Seite(n) / Ctrl+V')}
                                            <input
                                                type="file"
                                                multiple
                                                accept=".png,.jpg,.jpeg,.webp,.bmp,image/png,image/jpeg,image/webp,image/bmp"
                                                className="hidden"
                                                onChange={(e) => handleFileUpload(e, true)}
                                            />
                                        </label>
                                    )}
                                </div>

                                {/* Page Image Thumbnails */}
                                <div className="flex gap-3 overflow-x-auto pb-2 custom-scrollbar">
                                    {pageImages.map((img, idx) => (
                                        <div key={idx} className="relative shrink-0 w-32 bg-slate-100 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden group">
                                            <img
                                                src={img.dataUrl}
                                                alt={img.sourceName || `Seite ${idx + 1}`}
                                                className="w-32 h-40 object-cover object-top bg-white"
                                            />
                                            <div className="px-2 py-1 text-[10px] font-mono font-bold text-slate-600 dark:text-slate-300 truncate bg-slate-50 dark:bg-slate-900 border-t border-slate-200 dark:border-slate-700">
                                                S. {idx + 1} • {img.width}×{img.height}
                                            </div>
                                            {pageImages.length > 1 && (
                                                <button
                                                    type="button"
                                                    onClick={() => handleRemovePageImage(idx)}
                                                    className="absolute top-1 right-1 p-1 rounded-full bg-slate-900/75 text-white opacity-0 group-hover:opacity-100 hover:bg-rose-600 transition-opacity cursor-pointer"
                                                    title={safeT('btnDelete', 'Entfernen')}
                                                >
                                                    <Icon name="X" size={12} />
                                                </button>
                                            )}
                                        </div>
                                    ))}
                                </div>

                                {/* Profile Selector */}
                                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2">
                                    <div className="flex items-center justify-between text-xs">
                                        <span className="font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider text-[10px]">
                                            {safeT('pdfSelectProfileLabel', 'Dokument-Profil für Extraktion')}:
                                        </span>
                                        <span className="px-2 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300 font-bold text-[11px]">
                                            {getProfileBadgeLabel(effectiveProfile)}
                                        </span>
                                    </div>
                                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                                        {PROFILE_OPTIONS.filter(p => p.id !== 'auto').map(opt => {
                                            const active = effectiveProfile === opt.id;
                                            return (
                                                <button
                                                    key={opt.id}
                                                    type="button"
                                                    onClick={() => setDocProfile(opt.id)}
                                                    className={`px-2 py-2 rounded-xl text-[11px] font-bold border transition-all cursor-pointer ${
                                                        active
                                                            ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                                                            : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-indigo-400'
                                                    }`}
                                                >
                                                    {opt.label}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>

                                {/* Two Processing Paths: Weg A (Local OCR) & Weg B (Vision AI) */}
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    {/* WEG A: 100% Lokales Browser-OCR */}
                                    <div className="p-4 rounded-2xl border-2 border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/40 dark:bg-emerald-950/20 flex flex-col justify-between gap-3">
                                        <div className="space-y-1.5">
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-extrabold uppercase tracking-wider">
                                                    Weg A • 100% Lokal
                                                </span>
                                                <span className="text-[10px] font-mono text-emerald-700 dark:text-emerald-300 font-bold">
                                                    deu + fra + ita + eng
                                                </span>
                                            </div>
                                            <h4 className="font-extrabold text-sm sm:text-base text-slate-800 dark:text-slate-100">
                                                {safeT('pdfPathAOcrTitle', 'Lokales Browser-OCR (Tesseract.js)')}
                                            </h4>
                                            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                                                {safeT('pdfPathAOcrDesc', 'Wandelt die Seiten lokal im Browser in Text um. Danach läuft dein gewohnter PII-Scrubber — und es funktioniert auch mit reinen Text-Modellen wie qwen3-coder:30b oder gpt-oss:20b auf Ollama.')}
                                            </p>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={handleRunLocalOcr}
                                            className="w-full py-2 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm shadow-xs transition-colors flex items-center justify-center gap-2 cursor-pointer"
                                        >
                                            <Icon name="FileText" size={16} />
                                            {safeT('pdfBtnRunOcr', 'Lokales OCR starten')}
                                        </button>
                                    </div>

                                    {/* WEG B: Direkte Vision-KI */}
                                    <div className="p-4 rounded-2xl border-2 border-indigo-200 dark:border-indigo-800/60 bg-indigo-50/40 dark:bg-indigo-950/20 flex flex-col justify-between gap-3">
                                        <div className="space-y-1.5">
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="px-2 py-0.5 rounded-md bg-indigo-600 text-white text-[10px] font-extrabold uppercase tracking-wider">
                                                    Weg B • Multimodal
                                                </span>
                                                <span className={`text-[10px] font-mono font-bold ${isCloudModelFn(selectedModel) ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                                                    {selectedModel}
                                                </span>
                                            </div>
                                            <h4 className="font-extrabold text-sm sm:text-base text-slate-800 dark:text-slate-100">
                                                {safeT('pdfPathBVisionTitle', 'Direkte Vision-KI (ideal für PK-Tabellen)')}
                                            </h4>
                                            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                                                {isCloudModelFn(selectedModel)
                                                    ? safeT('pdfPathBVisionCloudDesc', 'Öffnet zuerst den interaktiven Schwärzungs-Canvas (Visual Blackout), damit du Name, AHV, Geburtsdatum & Arbeitgeber mit schwarzen Balken abdeckst, bevor das Bild gesendet wird.')
                                                    : safeT('pdfPathBVisionLocalDesc', 'Sendet die Seitenbilder direkt an dein lokales Ollama Vision-Modell (z.B. qwen2.5vl, gemma3, llama3.2-vision) — komplett offline.')}
                                            </p>
                                            {!modelSupportsVision && (
                                                <div className="p-2 rounded-lg bg-amber-100/80 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-800 text-[11px] text-amber-900 dark:text-amber-200">
                                                    ⚠ <strong>{selectedModel}</strong> {safeT('pdfVisionModelWarn', 'ist vermutlich ein reines Text-Modell. Nutze dafür Weg A (Lokales OCR) oder wähle oben ein Vision-Modell.')}
                                                </div>
                                            )}
                                        </div>
                                        <div className="flex flex-wrap gap-2">
                                            <button
                                                type="button"
                                                onClick={() => handleStartVisionFlow(false)}
                                                className="flex-1 py-2 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs sm:text-sm shadow-xs transition-colors flex items-center justify-center gap-2 cursor-pointer"
                                            >
                                                <Icon name={isCloudModelFn(selectedModel) ? 'Shield' : 'Sparkles'} size={16} />
                                                {isCloudModelFn(selectedModel)
                                                    ? safeT('pdfBtnOpenBlackout', 'Schwärzungs-Canvas öffnen')
                                                    : safeT('pdfBtnRunVisionLocal', 'Direkt mit Vision-KI starten')}
                                            </button>
                                            {!isCloudModelFn(selectedModel) && (
                                                <button
                                                    type="button"
                                                    onClick={() => handleStartVisionFlow(true)}
                                                    className="px-3 py-2 rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold hover:border-blue-400 hover:text-blue-600 shadow-xs transition-colors cursor-pointer"
                                                    title={safeT('pdfBtnOptionalBlackoutTooltip', 'Vor lokalem Vision-Scan optional Bereiche schwärzen')}
                                                >
                                                    <Icon name="EyeOff" size={15} />
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                {extractedText && extractedText.length > 20 && (
                                    <div className="flex justify-end pt-1">
                                        <button
                                            type="button"
                                            onClick={() => setPreferVisualMode(false)}
                                            className="text-xs font-bold text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-400 cursor-pointer"
                                        >
                                            {safeT('pdfUseRawTextAnyway', 'Stattdessen extrahierten Rohtext verwenden →')}
                                        </button>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {/* ============================================================
                        6. PRIVACY REVIEW STATE (TEXT MODE)
                       ============================================================ */}
                    {isReviewingText && (
                        <div className="flex-1 flex flex-col max-w-5xl mx-auto w-full">
                            <div className="mb-4 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700/50 rounded-2xl p-4 flex flex-col gap-3">
                                <div className="flex gap-3">
                                    <div className="text-amber-600 dark:text-amber-400 mt-0.5 shrink-0"><Icon name="Shield" size={22} /></div>
                                    <div className="flex-1">
                                        <h4 className="font-bold text-amber-900 dark:text-amber-300 text-sm sm:text-base mb-1">
                                            {safeT('pdfReviewTitle', 'Privatsphäre-Prüfung vor Cloud-Versand')} ({selectedModel})
                                        </h4>
                                        <p className="text-xs text-amber-800 dark:text-amber-200/90 leading-relaxed">
                                            {safeT('pdfReviewDescExtended', 'Sensible Daten (AHV, Geburtsdatum, Policen-/Vertragsnummern, Arbeitgeber, Adressen, IBANs, Personen- und Institutsnamen) wurden automatisch maskiert. Prüfe den Text unten und schwärze bei Bedarf weitere Eigennamen manuell, bevor du die Daten freigibst.')}
                                        </p>
                                    </div>
                                </div>

                                <div className="flex flex-wrap gap-1.5 text-[11px] font-mono">
                                    {[
                                        { k: 'ahv', label: safeT('pdfStatAhv', 'AHV') },
                                        { k: 'birthDate', label: safeT('pdfStatBirth', 'Geburtsdatum') },
                                        { k: 'policyNumbers', label: safeT('pdfStatPolicy', 'Policen/Nr.') },
                                        { k: 'personOrEmployer', label: safeT('pdfStatPerson', 'Person/Arbeitgeber') },
                                        { k: 'iban', label: 'IBAN' },
                                        { k: 'addressOrPhone', label: safeT('pdfStatAddr', 'Adresse/Tel.') },
                                        { k: 'email', label: 'E-Mail' },
                                        { k: 'banksAndInstitutes', label: safeT('pdfStatInst', 'Bank/Institut') }
                                    ].filter(item => (sanitizationStats[item.k] || 0) > 0).map(item => (
                                        <span key={item.k} className="px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-300 font-bold border border-emerald-200 dark:border-emerald-800">
                                            ✓ {item.label}: {sanitizationStats[item.k]}
                                        </span>
                                    ))}
                                </div>

                                {piiAuditFindings.length > 0 ? (
                                    <div className="p-2.5 rounded-xl bg-rose-100/80 dark:bg-rose-950/50 border border-rose-300 dark:border-rose-800 text-xs text-rose-900 dark:text-rose-200 flex items-start gap-2">
                                        <Icon name="AlertTriangle" size={15} className="text-rose-600 shrink-0 mt-0.5" />
                                        <div>
                                            <span className="font-bold">{safeT('pdfAuditWarnHeader', 'Prüf-Hinweis (mögliche Rest-PII):')}</span>{' '}
                                            {piiAuditFindings.join(' • ')}
                                        </div>
                                    </div>
                                ) : (
                                    <div className="p-2 rounded-xl bg-emerald-100/70 dark:bg-emerald-950/40 border border-emerald-300/70 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-2 font-semibold">
                                        <Icon name="ShieldCheck" size={15} className="text-emerald-600 shrink-0" />
                                        <span>{safeT('pdfAuditClean', 'Automatischer PII-Check: Keine ungeschwärzten AHV-, IBAN-, E-Mail- oder Anrede-Muster gefunden.')}</span>
                                    </div>
                                )}

                                <div className="flex flex-wrap items-center gap-2 pt-1">
                                    <input
                                        type="text"
                                        value={customRedactInput}
                                        onChange={e => setCustomRedactInput(e.target.value)}
                                        onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); handleApplyCustomRedaction(); } }}
                                        placeholder={safeT('pdfCustomRedactPlaceholder', 'Zusätzlichen Begriff überall schwärzen (z.B. Arbeitgeber, Nachname, Ort)...')}
                                        className="flex-1 min-w-[240px] px-3 py-1.5 text-xs rounded-xl bg-white dark:bg-slate-900 border border-amber-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-indigo-500"
                                    />
                                    <button
                                        type="button"
                                        onClick={handleApplyCustomRedaction}
                                        disabled={customRedactInput.trim().length < 2}
                                        className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white text-xs font-bold shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer"
                                    >
                                        <Icon name="EyeOff" size={13} /> {safeT('pdfBtnRedactTerm', 'Sofort schwärzen')}
                                    </button>
                                </div>
                            </div>

                            <div className="flex-1 flex flex-col rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 shadow-lg bg-slate-900 min-h-[240px]">
                                <div className="flex items-center justify-between px-4 py-2 bg-slate-800 border-b border-slate-700">
                                    <span className="text-xs font-mono font-medium text-slate-400 flex items-center gap-2">
                                        <Icon name="Edit" size={12} /> sanitized_payload.txt ({getProfileBadgeLabel(effectiveProfile)})
                                    </span>
                                    {customRedactedTerms.length > 0 && (
                                        <span className="text-[10px] font-mono text-emerald-400">
                                            +{customRedactedTerms.length} {safeT('pdfCustomRedactedCount', 'manuell geschwärzt')}
                                        </span>
                                    )}
                                </div>
                                <div className="p-4 overflow-y-auto flex-1 custom-scrollbar space-y-5">
                                    {sanitizedPagesReview.map((pageText, idx) => (
                                        <div key={idx} className="flex flex-col">
                                            <div className="text-xs font-bold text-slate-500 mb-1.5 uppercase tracking-wider">
                                                {safeT('pdfPage', 'Seite')} {idx + 1}
                                            </div>
                                            <textarea
                                                value={pageText}
                                                onChange={(e) => {
                                                    const newPages = [...sanitizedPagesReview];
                                                    newPages[idx] = e.target.value;
                                                    setSanitizedPagesReview(newPages);
                                                }}
                                                className="w-full min-h-[200px] bg-slate-950 border border-slate-700 rounded-xl p-3 font-mono text-[11px] leading-relaxed text-emerald-400/90 focus:border-indigo-500 outline-none resize-y custom-scrollbar"
                                                spellCheck="false"
                                            />
                                        </div>
                                    ))}
                                </div>
                            </div>

                            <div className="mt-4 flex flex-wrap justify-between items-center gap-3 shrink-0">
                                <span className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                                    <Icon name="Lock" size={12} className="text-emerald-500" />
                                    {safeT('pdfReviewOfflineHint', 'Tipp: Für 0% Cloud-Übertragung oben ein lokales Ollama-Modell wählen.')}
                                </span>
                                <div className="flex gap-2.5">
                                    <button
                                        onClick={() => { setIsReviewingText(false); }}
                                        className="px-4 py-2 rounded-lg text-slate-700 dark:text-slate-200 font-bold border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-blue-400 hover:text-blue-600 transition-colors cursor-pointer text-xs sm:text-sm"
                                    >
                                        {safeT('btnBack', 'Zurück')}
                                    </button>
                                    <button
                                        onClick={() => executeLLMAnalysis(sanitizedPagesReview, activeDicts)}
                                        className="bg-blue-600 hover:bg-blue-700 text-white px-5 py-2 rounded-lg font-bold shadow-xs transition-colors flex items-center gap-2 cursor-pointer text-xs sm:text-sm"
                                    >
                                        <Icon name="Send" size={15} /> {safeT('pdfBtnRelease', 'Daten freigeben & analysieren')}
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* ============================================================
                        7. READY TO ANALYZE STATE (CLEAN TEXT EXTRACTED)
                       ============================================================ */}
                    {showTextReadyView && (
                        <div className="flex-1 flex items-center justify-center py-2">
                            <div className="text-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-7 sm:p-8 rounded-3xl shadow-xl max-w-xl w-full">
                                <div className="w-16 h-16 mx-auto mb-4 bg-indigo-50 dark:bg-indigo-500/10 rounded-full flex items-center justify-center">
                                    <Icon name={isPensionProfile ? 'ShieldCheck' : 'FileText'} size={32} className={isPensionProfile ? 'text-teal-600 dark:text-teal-400' : 'text-blue-600 dark:text-blue-400'} />
                                </div>
                                <h3 className="text-xl font-bold text-slate-800 dark:text-slate-100 mb-2">
                                    {docDiagnostics?.qualityLabel === 'ocr_ok'
                                        ? safeT('pdfOcrReadSuccess', 'Text per lokalem OCR erkannt')
                                        : safeT('pdfReadSuccess', 'PDF lokal gelesen')} ({extractedPages.length} {safeT('pdfPagesUnit', 'Seite(n)')})
                                </h3>

                                <div className="my-4 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-left space-y-2.5">
                                    <div className="flex items-center justify-between gap-2 text-xs">
                                        <span className="font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider text-[10px]">
                                            {safeT('pdfDetectedProfileLabel', 'Erkanntes Profil (lokale Heuristik):')}
                                        </span>
                                        <span className="px-2.5 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300 font-bold">
                                            {getProfileBadgeLabel(detectedProfile)}
                                        </span>
                                    </div>
                                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                                        {PROFILE_OPTIONS.filter(p => p.id !== 'auto').map(opt => {
                                            const active = effectiveProfile === opt.id;
                                            return (
                                                <button
                                                    key={opt.id}
                                                    type="button"
                                                    onClick={() => setDocProfile(opt.id)}
                                                    className={`px-2 py-2 rounded-xl text-[11px] font-bold border transition-all cursor-pointer ${
                                                        active
                                                            ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                                                            : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-indigo-400'
                                                    }`}
                                                >
                                                    {opt.label}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>

                                <p className="text-slate-500 dark:text-slate-400 text-xs sm:text-sm mb-5">
                                    {isCloudModelFn(selectedModel)
                                        ? safeT('pdfCloudPrepareNotice', 'Cloud-Modell aktiv: Im nächsten Schritt wird der Text automatisch geschwärzt und dir vor dem Versand zur Prüfung angezeigt.')
                                        : safeT('pdfLocalAnalyzeNotice', 'Lokales Ollama-Modell aktiv: Analyse läuft 100% offline auf deinem Gerät.')}
                                </p>

                                <div className="flex gap-2.5">
                                    <button
                                        onClick={resetScanner}
                                        className="px-4 py-2.5 rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold text-xs sm:text-sm text-slate-700 dark:text-slate-200 hover:border-blue-400 hover:text-blue-600 transition-colors cursor-pointer"
                                    >
                                        {safeT('btnBack', 'Zurück')}
                                    </button>
                                    <button
                                        onClick={prepareAnalysis}
                                        className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-bold px-5 py-2.5 rounded-lg shadow-xs transition-colors flex justify-center items-center gap-2 cursor-pointer text-xs sm:text-sm"
                                    >
                                        <Icon name={isCloudModelFn(selectedModel) ? 'Shield' : 'Sparkles'} size={18} />
                                        {isCloudModelFn(selectedModel)
                                            ? safeT('pdfBtnToPrivacyReview', 'Datenschutz-Prüfung öffnen')
                                            : safeT('pdfBtnStartLocal', 'Analyse starten (Lokal)')}
                                    </button>
                                </div>

                                {(rawPdfBytes || pageImages.length > 0) && (
                                    <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
                                        <button
                                            type="button"
                                            onClick={handleSwitchPdfToVisualMode}
                                            className="text-xs font-bold text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-400 cursor-pointer"
                                        >
                                            {safeT('pdfSwitchToVisualOption', 'Komplexe Tabelle? Stattdessen als Bild (OCR / Vision-KI) verarbeiten →')}
                                        </button>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {/* ============================================================
                        8. FINISHED RESULTS STATE
                       ============================================================ */}
                    {hasResults && !isLoading && !isLlmProcessing && !isReviewingText && !isBlackoutMode && (
                        <div className="grid grid-cols-1 lg:grid-cols-4 gap-5">
                            <div className="lg:col-span-1 flex flex-col h-[68vh]">
                                <h4 className="font-bold text-xs text-slate-400 uppercase tracking-wider mb-2.5 flex items-center justify-between">
                                    <span className="flex items-center gap-1.5">
                                        <Icon name={analyzedVisionPages.length > 0 ? 'FileText' : 'Code'} size={14} />
                                        {analyzedVisionPages.length > 0
                                            ? safeT('pdfVisionPreview', 'Vision-Seiten')
                                            : safeT('pdfRawText', 'PDF Rohtext')}
                                    </span>
                                    <span className="text-[10px] px-2 py-0.5 rounded bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300">
                                        {getProfileBadgeLabel(effectiveProfile)}
                                    </span>
                                </h4>
                                <div className="flex-1 flex flex-col rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-900">
                                    <div className="flex items-center justify-between px-4 py-2 bg-slate-800 border-b border-slate-700">
                                        <div className="flex items-center gap-1.5">
                                            <div className="w-2.5 h-2.5 rounded-full bg-red-500/80"></div>
                                            <div className="w-2.5 h-2.5 rounded-full bg-yellow-500/80"></div>
                                            <div className="w-2.5 h-2.5 rounded-full bg-green-500/80"></div>
                                        </div>
                                        <span className="text-[10px] font-mono text-slate-500">
                                            {analyzedVisionPages.length > 0 ? `vision_${analyzedVisionPages.length}p.png` : 'raw_data.txt'}
                                        </span>
                                    </div>
                                    {analyzedVisionPages.length > 0 ? (
                                        <div className="p-3 overflow-y-auto space-y-3 flex-1 custom-scrollbar">
                                            {analyzedVisionPages.map((pg, idx) => (
                                                <div key={idx} className="rounded-lg overflow-hidden border border-slate-700 bg-white">
                                                    <img src={pg.dataUrl} alt={`Seite ${idx + 1}`} className="w-full h-auto" />
                                                </div>
                                            ))}
                                        </div>
                                    ) : (
                                        <div className="p-3.5 overflow-y-auto whitespace-pre-wrap font-mono text-[10px] leading-relaxed text-emerald-400/80 flex-1 custom-scrollbar">
                                            {extractedText}
                                        </div>
                                    )}
                                </div>
                            </div>

                            <div className="lg:col-span-3 flex flex-col gap-4 max-h-[68vh] overflow-y-auto pr-1 custom-scrollbar">
                                <div className="p-3.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm flex flex-wrap items-center justify-between gap-3 shrink-0">
                                    <div className="flex items-center gap-3">
                                        <div className="p-2 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                                            <Icon name={isPensionProfile ? 'Landmark' : 'Target'} size={18} className="text-blue-600 dark:text-blue-400" />
                                        </div>
                                        <div className="flex flex-col">
                                            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-0.5">
                                                {isPensionProfile
                                                    ? safeT('pdfTargetPensionAccount', 'Ziel-Vorsorgekonto (PK / 3a) auswählen')
                                                    : safeT('pdfTargetAccount', 'Ziel-Konto auswählen')}
                                            </label>
                                            <select
                                                className="text-xs sm:text-sm py-1.5 px-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg outline-none font-bold text-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-blue-500/50 min-w-[240px]"
                                                value={selectedAssetId}
                                                onChange={e => setSelectedAssetId(e.target.value)}
                                            >
                                                <option value="">{safeT('pdfSelectPrompt', '-- Bitte wählen --')}</option>
                                                {recommendedPensionAssets.length > 0 && (
                                                    <optgroup label={safeT('pdfRecommendedPensionAccounts', '★ Empfohlene Vorsorgekonten')}>
                                                        {recommendedPensionAssets.map(asset => (
                                                            <option key={`rec_${asset.id}`} value={asset.id}>
                                                                {asset.name} ({asset.assetClass} • {asset.currency || baseCurrency})
                                                            </option>
                                                        ))}
                                                    </optgroup>
                                                )}
                                                {(data?.banks || []).map(bank => {
                                                    const bankAssets = getBankAssets(bank);
                                                    if (bankAssets.length === 0) return null;
                                                    return (
                                                        <optgroup key={bank.id} label={bank.name}>
                                                            {bankAssets.map(asset => (
                                                                <option key={asset.id} value={asset.id}>
                                                                    {asset.name} ({asset.currency || baseCurrency})
                                                                </option>
                                                            ))}
                                                        </optgroup>
                                                    );
                                                })}
                                            </select>
                                        </div>
                                    </div>

                                    <div className="flex flex-wrap items-center gap-2">
                                        <button
                                            type="button"
                                            onClick={resetScanner}
                                            className="px-3 py-2 rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-blue-400 hover:text-blue-600 text-xs font-bold text-slate-700 dark:text-slate-200 shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer"
                                        >
                                            <Icon name="RefreshCw" size={12} /> {safeT('pdfRepeatAnalysis', 'Neue Datei')}
                                        </button>

                                        <button
                                            type="button"
                                            onClick={handleAddManualTransaction}
                                            className="px-3 py-2 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-900/30 hover:bg-blue-100 text-xs font-bold text-blue-700 dark:text-blue-300 transition-colors flex items-center gap-1.5 cursor-pointer"
                                        >
                                            <Icon name="Plus" size={13} /> {safeT('btnAddRow', 'Buchungszeile')}
                                        </button>
                                    </div>
                                </div>

                                {/* PK- & VORSORGE-PRÜFKARTE */}
                                {pensionData && (
                                    <div className="bg-white dark:bg-slate-900 border border-teal-200 dark:border-teal-800/70 rounded-2xl shadow-sm overflow-hidden shrink-0">
                                        <div className="px-4 py-3 bg-gradient-to-r from-teal-50 to-emerald-50/60 dark:from-teal-950/50 dark:to-slate-900 border-b border-teal-200/70 dark:border-teal-800/50 flex flex-wrap justify-between items-center gap-2">
                                            <div className="flex items-center gap-2">
                                                <Icon name="ShieldCheck" size={18} className="text-teal-600 dark:text-teal-400" />
                                                <div>
                                                    <h4 className="font-extrabold text-sm text-teal-900 dark:text-teal-200">
                                                        {safeT('pdfPensionCardTitle', 'Erkannte PK- / Vorsorge-Kennzahlen (editierbar, 0% PII)')}
                                                    </h4>
                                                    <p className="text-[11px] text-teal-700/80 dark:text-teal-300/80">
                                                        {safeT('pdfPlanTypeLabel', 'Plan-Typ')}: <span className="font-mono font-bold">{pensionData.planType}</span> • {safeT('currency', 'Währung')}: <span className="font-mono font-bold">{pensionData.currency}</span>
                                                    </p>
                                                </div>
                                            </div>

                                            <button
                                                type="button"
                                                onClick={applyPensionPackage}
                                                disabled={!selectedAssetId}
                                                className={`px-4 py-2 rounded-lg text-xs font-bold shadow-xs transition-colors flex items-center gap-1.5 ${
                                                    selectedAssetId
                                                        ? (pensionPackageApplied
                                                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300 border border-emerald-300 cursor-pointer'
                                                            : 'bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-500 hover:to-emerald-500 text-white cursor-pointer')
                                                        : 'bg-slate-200 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
                                                }`}
                                            >
                                                <Icon name={pensionPackageApplied ? 'Check' : 'Save'} size={14} />
                                                {pensionPackageApplied
                                                    ? safeT('pdfPensionAppliedAgain', 'Übernommen (erneut speichern)')
                                                    : safeT('pdfBtnApplyPension', 'Saldo & Kennzahlen übernehmen')}
                                            </button>
                                        </div>

                                        <div className="p-4 space-y-4">
                                            {(pensionData.extractionNotes || (pensionData.warnings && pensionData.warnings.length > 0)) && (
                                                <div className="space-y-2">
                                                    {pensionData.extractionNotes && (
                                                        <div className="p-2.5 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/70 dark:border-blue-800/50 text-xs text-blue-900 dark:text-blue-200 flex items-start gap-2">
                                                            <Icon name="Info" size={14} className="text-blue-500 shrink-0 mt-0.5" />
                                                            <span><strong>{safeT('pdfInstituteStructureLabel', 'Instituts-Struktur')}:</strong> {pensionData.extractionNotes}</span>
                                                        </div>
                                                    )}
                                                    {(pensionData.warnings || []).map((w, wi) => (
                                                        <div key={wi} className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
                                                            <Icon name="AlertTriangle" size={14} className="text-amber-500 shrink-0 mt-0.5" />
                                                            <span>{w}</span>
                                                        </div>
                                                    ))}
                                                </div>
                                            )}

                                            {/* A. Stichtags-Saldo */}
                                            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2.5">
                                                <label className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-100 cursor-pointer">
                                                    <input
                                                        type="checkbox"
                                                        checked={applyBalanceFlag}
                                                        onChange={e => setApplyBalanceFlag(e.target.checked)}
                                                        className="w-4 h-4 accent-teal-600 rounded"
                                                    />
                                                    <span>{safeT('pdfOptSaveBalance', 'Gesamt-Altersguthaben als Stichtags-Saldo (balances) eintragen')}</span>
                                                </label>

                                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                                    <div>
                                                        <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">{safeT('pkAsOfDate', 'Ausweis-Stichtag')}</label>
                                                        <input
                                                            type="date"
                                                            value={pensionData.asOfDate || ''}
                                                            onChange={e => handlePensionFieldChange('asOfDate', e.target.value)}
                                                            className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-mono"
                                                        />
                                                    </div>
                                                    <div>
                                                        <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">{safeT('pkTotalCapital', 'Gesamt-Altersguthaben')} ({pensionData.currency})</label>
                                                        <input
                                                            type="number"
                                                            step="any"
                                                            value={pensionData.totalCapital ?? ''}
                                                            onChange={e => handlePensionFieldChange('totalCapital', e.target.value)}
                                                            className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-teal-400 dark:border-teal-700 text-sm font-mono font-black text-teal-700 dark:text-teal-300"
                                                        />
                                                    </div>
                                                    <div>
                                                        <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">{safeT('pkInterestRateAsset', 'Verzinsung (%) → Asset-Feld')}</label>
                                                        <div className="flex items-center gap-2">
                                                            <input
                                                                type="number"
                                                                step="0.01"
                                                                value={pensionData.interestRatePct ?? ''}
                                                                onChange={e => handlePensionFieldChange('interestRatePct', e.target.value)}
                                                                placeholder="2.25"
                                                                className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-mono"
                                                            />
                                                            <input
                                                                type="checkbox"
                                                                checked={applyInterestRateFlag}
                                                                onChange={e => setApplyInterestRateFlag(e.target.checked)}
                                                                title={safeT('pkApplyInterestTooltip', 'Zinssatz ins Asset übernehmen')}
                                                                className="w-4 h-4 accent-teal-600 rounded shrink-0"
                                                            />
                                                        </div>
                                                    </div>
                                                </div>

                                                {existingBalanceOnDate && applyBalanceFlag && (
                                                    <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 flex flex-wrap items-center justify-between gap-2 text-xs">
                                                        <span className="text-amber-900 dark:text-amber-200 font-semibold">
                                                            ⚠ {safeT('pdfBalanceConflictPrefix', 'Bereits vorhandener Saldo per')} {pensionData.asOfDate} ({formatMoneyPreview(existingBalanceOnDate.amount, selectedTargetAsset?.currency)}):
                                                        </span>
                                                        <div className="flex gap-2">
                                                            <label className="flex items-center gap-1 cursor-pointer font-bold">
                                                                <input type="radio" name="balConflict" checked={balanceConflictMode === 'update'} onChange={() => setBalanceConflictMode('update')} />
                                                                {safeT('pdfConflictUpdate', 'Aktualisieren')}
                                                            </label>
                                                            <label className="flex items-center gap-1 cursor-pointer font-bold">
                                                                <input type="radio" name="balConflict" checked={balanceConflictMode === 'skip'} onChange={() => setBalanceConflictMode('skip')} />
                                                                {safeT('pdfConflictKeep', 'Bestehenden behalten')}
                                                            </label>
                                                        </div>
                                                    </div>
                                                )}
                                            </div>

                                            {/* B. Detail-Kennzahlen */}
                                            <div className="space-y-2.5">
                                                <label className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-100 cursor-pointer">
                                                    <input
                                                        type="checkbox"
                                                        checked={applyPensionProfileFlag}
                                                        onChange={e => setApplyPensionProfileFlag(e.target.checked)}
                                                        className="w-4 h-4 accent-teal-600 rounded"
                                                    />
                                                    <span>{safeT('pdfOptSavePensionProfile', 'Vorsorge-Detailkennzahlen am Asset speichern (pensionProfile)')}</span>
                                                </label>

                                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                                                    {[
                                                        { f: 'mandatoryBvgCapital', l: safeT('pkMandatoryBvg', 'davon BVG-Obligatorium') },
                                                        { f: 'extraMandatoryCapital', l: safeT('pkExtraMandatory', 'Überobligatorium') },
                                                        { f: 'additionalAccountsCapital', l: safeT('pkAdditionalPots', 'Zusatzkonto / 1e-Plan') },
                                                        { f: 'maxBuyInPotential', l: safeT('pkMaxBuyIn', 'Max. Einkaufspotenzial') },
                                                        { f: 'wefWithdrawalAmount', l: safeT('pkWefWithdrawal', 'WEF-Vorbezug') },
                                                        { f: 'projectedCapitalAtRetirement', l: `${safeT('pkProjCapital', 'Proj. Kapital')} (${pensionData.retirementAge || 65})` },
                                                        { f: 'projectedAnnualPension', l: safeT('pkProjAnnualPension', 'Proj. Jahresrente') },
                                                        { f: 'projectedMonthlyPension', l: safeT('pkProjMonthlyPension', 'Proj. Monatsrente') },
                                                        { f: 'conversionRatePct', l: safeT('pkConversionRate', 'Umwandlungssatz (%)') },
                                                        { f: 'annualEmployeeContribution', l: safeT('pkContribEmployee', 'Sparbeitrag AN / Jahr') },
                                                        { f: 'annualEmployerContribution', l: safeT('pkContribEmployer', 'Sparbeitrag AG / Jahr') },
                                                        { f: 'insuredSalary', l: safeT('pkInsuredSalary', 'Versicherter Lohn') }
                                                    ].map(item => (
                                                        <div key={item.f} className="bg-slate-50 dark:bg-slate-800/40 p-2 rounded-xl border border-slate-200/70 dark:border-slate-700/70">
                                                            <label className="block text-[10px] font-bold text-slate-400 truncate mb-1" title={item.l}>{item.l}</label>
                                                            <input
                                                                type="number"
                                                                step="any"
                                                                value={pensionData[item.f] ?? ''}
                                                                onChange={e => handlePensionFieldChange(item.f, e.target.value)}
                                                                placeholder="–"
                                                                className="w-full px-2 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-mono font-bold text-slate-800 dark:text-slate-100"
                                                            />
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>

                                            {/* C. Optionales PK-Einkaufs-Szenario */}
                                            {Number(pensionData.maxBuyInPotential || 0) > 0 && (
                                                <div className="p-3 rounded-xl bg-indigo-50/60 dark:bg-indigo-950/20 border border-indigo-200/70 dark:border-indigo-800/50 flex flex-wrap items-center justify-between gap-3 text-xs">
                                                    <label className="flex items-center gap-2 font-bold text-indigo-900 dark:text-indigo-200 cursor-pointer">
                                                        <input
                                                            type="checkbox"
                                                            checked={createBuyInScenarioFlag}
                                                            onChange={e => setCreateBuyInScenarioFlag(e.target.checked)}
                                                            className="w-4 h-4 accent-indigo-600 rounded"
                                                        />
                                                        <span>{safeT('pdfOptBuyInScenario', 'Optional als Finanz-Szenario anlegen (PK-Einkauf planen):')}</span>
                                                    </label>
                                                    {createBuyInScenarioFlag && (
                                                        <div className="flex items-center gap-2">
                                                            <input
                                                                type="number"
                                                                step="any"
                                                                value={buyInScenarioAmount}
                                                                onChange={e => setBuyInScenarioAmount(e.target.value)}
                                                                placeholder={safeT('amount', 'Betrag')}
                                                                className="w-28 px-2 py-1 rounded-lg bg-white dark:bg-slate-900 border border-indigo-300 dark:border-indigo-700 font-mono text-xs font-bold"
                                                            />
                                                            <input
                                                                type="date"
                                                                value={buyInScenarioDate}
                                                                onChange={e => setBuyInScenarioDate(e.target.value)}
                                                                className="px-2 py-1 rounded-lg bg-white dark:bg-slate-900 border border-indigo-300 dark:border-indigo-700 font-mono text-xs"
                                                            />
                                                        </div>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                )}

                                {/* BUCHUNGEN */}
                                {transactions.length > 0 && (
                                    <div className="border border-slate-200 dark:border-slate-700/60 rounded-2xl overflow-hidden bg-white dark:bg-slate-900 shadow-sm flex flex-col">
                                        <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2">
                                            <div className="flex items-center gap-2">
                                                <Icon name="List" size={14} className="text-indigo-500" />
                                                <span className="font-bold text-xs sm:text-sm text-slate-700 dark:text-slate-200">
                                                    {safeT('pdfExtractedBookingsTitle', 'Erkannte Buchungen')} ({pendingCount} {safeT('pdfLabelOpen', 'offen')}{appliedCount > 0 ? `, ${appliedCount} ${safeT('labelAppliedCount', 'übernommen')}` : ''})
                                                </span>
                                            </div>

                                            <div className="flex items-center gap-2">
                                                {appliedCount > 0 && (
                                                    <button
                                                        type="button"
                                                        onClick={() => setShowAppliedRows(v => !v)}
                                                        className="px-2.5 py-1 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 cursor-pointer"
                                                    >
                                                        {showAppliedRows ? safeT('btnHideApplied', 'Übernommene ausblenden') : `${appliedCount} ${safeT('labelAppliedCount', 'übernommen')}`}
                                                    </button>
                                                )}

                                                {pendingCount > 0 && selectedAssetId && (
                                                    <button
                                                        type="button"
                                                        onClick={applyAllTransactions}
                                                        className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold px-4 py-1.5 rounded-lg shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer"
                                                    >
                                                        <Icon name="Save" size={14} />
                                                        {safeT('pdfTakeoverAll', 'Alle übernehmen')} ({pendingCount})
                                                    </button>
                                                )}
                                            </div>
                                        </div>

                                        {pensionData && applyBalanceFlag && (
                                            <div className="px-4 py-2 bg-sky-50/70 dark:bg-sky-950/30 border-b border-sky-200/70 dark:border-sky-800/50 text-[11px] text-sky-900 dark:text-sky-200 flex items-center gap-2">
                                                <Icon name="Info" size={13} className="text-sky-500 shrink-0" />
                                                <span>
                                                    <strong>{safeT('pdfNoDoubleCountTitle', 'Kein Doppelzählungs-Risiko:')}</strong>{' '}
                                                    {safeT('pdfNoDoubleCountDesc', 'Buchungen bis zum Stichtag werden als Historie protokolliert, aber von der DataEngine nicht zusätzlich auf den Endsaldo addiert.')} ({pensionData.asOfDate})
                                                </span>
                                            </div>
                                        )}

                                        {pendingCount === 0 && !showAppliedRows ? (
                                            <div className="p-6 text-center text-xs text-emerald-700 dark:text-emerald-300 font-semibold">
                                                ✓ {safeT('pdfNoMoreBookings', 'Alle erkannten Buchungen wurden übernommen.')}
                                            </div>
                                        ) : (
                                            <div className="overflow-x-auto custom-scrollbar">
                                                <table className="w-full text-left text-xs border-collapse">
                                                    <thead className="bg-slate-50/90 dark:bg-slate-800/90 border-b border-slate-200 dark:border-slate-700 text-[10px] uppercase text-slate-400">
                                                        <tr>
                                                            <th className="px-3 py-2.5 font-bold">{safeT('pdfColDate', 'Datum')}</th>
                                                            <th className="px-3 py-2.5 font-bold">{safeT('pdfColDesc', 'Beschreibung')}</th>
                                                            <th className="px-3 py-2.5 font-bold">{safeT('pdfColTypeCat', 'Typ & Kategorie')}</th>
                                                            <th className="px-3 py-2.5 font-bold text-right">{safeT('pdfColAmount', 'Betrag')}</th>
                                                            <th className="px-3 py-2.5 font-bold text-center w-20">{safeT('pdfColAction', 'Aktion')}</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/50">
                                                        {transactions.map((tx, idx) => {
                                                            if (tx.isApplied && !showAppliedRows) return null;
                                                            const isPositiveVisual = ['Einzahlung', 'Zinszahlung', 'Dividende', 'Verkauf'].includes(tx.type) || (tx.type === 'Wertanpassung' && Number(tx.amount) >= 0);
                                                            const availableSubCats = activeBookingCategories[tx.type] || ['Sonstiges'];
                                                            const dupFlag = duplicateFlags[idx];
                                                            const isPostCheckpoint = pensionData?.asOfDate && applyBalanceFlag && tx.date > pensionData.asOfDate;
                                                            const showSecFields = ['Kauf', 'Verkauf', 'Wertanpassung'].includes(tx.type) && (effectiveProfile === 'securities' || tx.shares || tx.price);

                                                            return (
                                                                <tr key={idx} className={`transition-colors ${tx.isApplied ? 'bg-emerald-50/40 dark:bg-emerald-900/15 opacity-65' : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/30'}`}>
                                                                    <td className="px-3 py-2.5 align-top">
                                                                        <input
                                                                            type="date"
                                                                            disabled={tx.isApplied}
                                                                            className="bg-slate-100 dark:bg-slate-800/60 border border-transparent focus:border-indigo-400 rounded-lg px-2 py-1.5 w-[122px] text-xs font-mono text-slate-700 dark:text-slate-200 outline-none"
                                                                            value={tx.date || ''}
                                                                            onChange={(e) => handleTransactionChange(idx, 'date', e.target.value)}
                                                                        />
                                                                        {isPostCheckpoint && (
                                                                            <div className="text-[9px] font-bold text-amber-600 dark:text-amber-400 mt-1">
                                                                                &gt; {safeT('pdfPostCheckpointTag', 'Stichtag (+Saldo)')}
                                                                            </div>
                                                                        )}
                                                                    </td>
                                                                    <td className="px-3 py-2.5 align-top">
                                                                        <div className="flex flex-col gap-1.5">
                                                                            <div className="flex items-center gap-1.5">
                                                                                <input
                                                                                    type="text"
                                                                                    disabled={tx.isApplied}
                                                                                    className="bg-slate-100 dark:bg-slate-800/60 border border-transparent focus:border-indigo-400 rounded-lg px-2.5 py-1.5 w-full text-xs font-bold text-slate-800 dark:text-slate-200 outline-none"
                                                                                    value={tx.vendor || ''}
                                                                                    onChange={(e) => handleTransactionChange(idx, 'vendor', e.target.value)}
                                                                                    placeholder={safeT('pdfPlaceholderDesc', 'Beschreibung')}
                                                                                />
                                                                                {dupFlag === 'exact' && (
                                                                                    <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300 shrink-0" title={safeT('wizDupExactTooltip', 'Exakt identische Buchung existiert bereits im Zielkonto')}>
                                                                                        DUP
                                                                                    </span>
                                                                                )}
                                                                                {dupFlag === 'possible' && (
                                                                                    <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300 shrink-0" title={safeT('wizDupPossibleTooltip', 'Gleicher Tag & Betrag bereits im Konto')}>
                                                                                        ≈
                                                                                    </span>
                                                                                )}
                                                                            </div>

                                                                            {showSecFields && (
                                                                                <div className="flex flex-wrap gap-1.5 text-[10px]">
                                                                                    <input
                                                                                        type="number"
                                                                                        step="any"
                                                                                        disabled={tx.isApplied}
                                                                                        value={tx.shares ?? ''}
                                                                                        onChange={e => handleTransactionChange(idx, 'shares', e.target.value)}
                                                                                        placeholder={safeT('labelPcs', 'Stk.')}
                                                                                        className="w-20 px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 font-mono"
                                                                                    />
                                                                                    <input
                                                                                        type="number"
                                                                                        step="any"
                                                                                        disabled={tx.isApplied}
                                                                                        value={tx.price ?? ''}
                                                                                        onChange={e => handleTransactionChange(idx, 'price', e.target.value)}
                                                                                        placeholder={safeT('labelPriceShort', 'Kurs')}
                                                                                        className="w-24 px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 font-mono"
                                                                                    />
                                                                                    <input
                                                                                        type="number"
                                                                                        step="any"
                                                                                        disabled={tx.isApplied}
                                                                                        value={tx.exchangeRate ?? ''}
                                                                                        onChange={e => handleTransactionChange(idx, 'exchangeRate', e.target.value)}
                                                                                        placeholder="FX"
                                                                                        className="w-20 px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 font-mono"
                                                                                    />
                                                                                </div>
                                                                            )}
                                                                        </div>
                                                                    </td>
                                                                    <td className="px-3 py-2.5 align-top">
                                                                        <div className="flex flex-col gap-1.5">
                                                                            <div className="flex gap-1.5">
                                                                                <select
                                                                                    disabled={tx.isApplied}
                                                                                    className={`bg-white dark:bg-slate-800 border rounded-lg px-2 py-1.5 text-xs font-bold outline-none ${isPositiveVisual ? 'border-emerald-200 text-emerald-700 dark:border-emerald-900 dark:text-emerald-400' : 'border-rose-200 text-rose-700 dark:border-rose-900 dark:text-rose-400'}`}
                                                                                    value={tx.type || ''}
                                                                                    onChange={(e) => handleTransactionChange(idx, 'type', e.target.value)}
                                                                                >
                                                                                    {availableTypes.map(typeOpt => <option key={typeOpt} value={typeOpt}>{safeT(typeOpt, typeOpt)}</option>)}
                                                                                </select>

                                                                                <select
                                                                                    disabled={tx.isApplied}
                                                                                    className="flex-1 bg-slate-100 dark:bg-slate-800/60 border border-transparent focus:border-indigo-400 rounded-lg px-2 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 outline-none"
                                                                                    value={tx.category || ''}
                                                                                    onChange={(e) => handleTransactionChange(idx, 'category', e.target.value)}
                                                                                >
                                                                                    <option value="">{safeT('pdfSelectCat', 'Kategorie wählen')}</option>
                                                                                    {availableSubCats.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                                                                                </select>
                                                                            </div>

                                                                            {(tx.category === 'Dividenden' || tx.type === 'Dividende') && (
                                                                                <div className="relative">
                                                                                    <div className="absolute inset-y-0 left-2 flex items-center pointer-events-none">
                                                                                        <Icon name="ArrowRight" size={11} className="text-indigo-400" />
                                                                                    </div>
                                                                                    <select
                                                                                        disabled={tx.isApplied}
                                                                                        className="w-full pl-6 pr-2 py-1 bg-indigo-50/50 dark:bg-indigo-900/20 border border-indigo-200 dark:border-indigo-800 rounded-lg text-xs font-medium text-indigo-700 dark:text-indigo-300 outline-none"
                                                                                        value={tx.sourceAssetId || ''}
                                                                                        onChange={(e) => handleTransactionChange(idx, 'sourceAssetId', e.target.value)}
                                                                                    >
                                                                                        <option value="">{safeT('pdfSelectSource', '-- Ursprungs-Depot (Optional) --')}</option>
                                                                                        {(data?.banks || []).map(bank => {
                                                                                            const bankAssets = getBankAssets(bank).filter(a => a.id !== selectedAssetId);
                                                                                            if (bankAssets.length === 0) return null;
                                                                                            return (
                                                                                                <optgroup key={bank.id} label={bank.name}>
                                                                                                    {bankAssets.map(asset => (
                                                                                                        <option key={asset.id} value={asset.id}>{asset.name}</option>
                                                                                                    ))}
                                                                                                </optgroup>
                                                                                            );
                                                                                        })}
                                                                                    </select>
                                                                                </div>
                                                                            )}
                                                                        </div>
                                                                    </td>
                                                                    <td className="px-3 py-2.5 text-right align-top">
                                                                        <input
                                                                            type="number"
                                                                            step="any"
                                                                            disabled={tx.isApplied}
                                                                            className={`bg-slate-100 dark:bg-slate-800/60 border border-transparent focus:border-indigo-400 rounded-lg px-2.5 py-1.5 w-[108px] text-right text-xs sm:text-sm font-mono font-black outline-none ${isPositiveVisual ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-800 dark:text-slate-200'}`}
                                                                            value={tx.amount ?? ''}
                                                                            onChange={(e) => handleTransactionChange(idx, 'amount', e.target.value)}
                                                                        />
                                                                    </td>
                                                                    <td className="px-3 py-2.5 text-center align-top">
                                                                        <div className="flex items-center justify-center gap-1">
                                                                            <button
                                                                                type="button"
                                                                                onClick={() => applySingleTransaction(idx)}
                                                                                disabled={tx.isApplied || !selectedAssetId}
                                                                                className={`p-1.5 rounded-lg font-bold transition-all ${
                                                                                    tx.isApplied
                                                                                        ? 'bg-emerald-100 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-400 cursor-default'
                                                                                        : selectedAssetId
                                                                                            ? 'bg-indigo-50 text-indigo-600 hover:bg-indigo-600 hover:text-white dark:bg-indigo-500/15 dark:text-indigo-300 cursor-pointer'
                                                                                            : 'bg-slate-100 text-slate-400 dark:bg-slate-800 cursor-not-allowed'
                                                                                }`}
                                                                                title={tx.isApplied ? safeT('labelAlreadyApplied', 'Bereits übernommen') : (!selectedAssetId ? safeT('pdfBtnSelectAccount', 'Konto wählen') : safeT('pdfBtnTakeoverSingle', 'Einzeln übernehmen'))}
                                                                            >
                                                                                {tx.isApplied ? <Icon name="Check" size={14} /> : <Icon name="Plus" size={14} />}
                                                                            </button>
                                                                            {!tx.isApplied && (
                                                                                <button
                                                                                    type="button"
                                                                                    onClick={() => handleRemoveTransaction(idx)}
                                                                                    className="p-1.5 rounded-lg text-gray-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/30 transition-colors cursor-pointer"
                                                                                    title={safeT('btnDelete', 'Entfernen')}
                                                                                >
                                                                                    <Icon name="Trash" size={14} />
                                                                                </button>
                                                                            )}
                                                                        </div>
                                                                    </td>
                                                                </tr>
                                                            );
                                                        })}
                                                    </tbody>
                                                </table>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                </div>

                {/* Footer */}
                <div className="px-6 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80 flex justify-between items-center shrink-0 rounded-b-3xl">
                    <span className="text-[11px] text-slate-400 hidden sm:flex items-center gap-1.5">
                        <Icon name="ShieldCheck" size={13} className="text-emerald-500" />
                        {isCloudModelFn(selectedModel)
                            ? safeT('pdfFooterCloudShield', 'Cloud-Modus mit Pflicht-Schwärzung (Text & Visual Blackout)')
                            : safeT('pdfFooterLocalShield', '100% lokaler Modus (Ollama / Browser-OCR) — keine Daten verlassen das Gerät')}
                    </span>
                    <button
                        onClick={() => setModalObj(null)}
                        className="px-5 py-2 rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs sm:text-sm font-bold hover:border-blue-400 hover:text-blue-600 transition-colors cursor-pointer ml-auto"
                    >
                        {safeT('pdfBtnDone', 'Fertig / Schliessen')}
                    </button>
                </div>
            </div>

            <style dangerouslySetInnerHTML={{__html: `
                @keyframes progress-indeterminate {
                    0% { transform: translateX(-100%); }
                    100% { transform: translateX(200%); }
                }
                .animate-progress-indeterminate { animation: progress-indeterminate 1.5s infinite linear; }
                .custom-scrollbar::-webkit-scrollbar { width: 6px; height: 6px; }
                .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
                .custom-scrollbar::-webkit-scrollbar-thumb { background-color: rgba(156, 163, 175, 0.3); border-radius: 20px; }
                .custom-scrollbar:hover::-webkit-scrollbar-thumb { background-color: rgba(156, 163, 175, 0.5); }
            `}} />
        </div>
    );
};

module.exports = PdfScanner;
