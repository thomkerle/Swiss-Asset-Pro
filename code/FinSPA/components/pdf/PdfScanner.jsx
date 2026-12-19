const React = require('react');
const { useState, useMemo, useEffect } = React;

const getRequire = () => { try { return require; } catch (e) { return () => ({}); } };
const safeRequire = getRequire();
const Icon = safeRequire('../Icons.jsx') || window.Icon || (({name}) => <span>[{name}]</span>);

const getLocalTodayStr = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const makeUniqueBookingId = (idx = 0) => {
    const rand = Math.random().toString(36).substring(2, 8);
    return `pdf_${Date.now()}_${idx}_${rand}`;
};

const parseAmountSafe = (raw) => {
    if (typeof raw === 'number') return isFinite(raw) ? Math.abs(raw) : 0;
    if (!raw) return 0;
    let s = String(raw).trim().replace(/\b[A-Z]{3}\b/gi, '').replace(/[CHF€$£¥\s\u00A0\u0027\u2019\u0060\u00B4_]/g, '');
    if (s.includes(',') && s.includes('.')) {
        s = s.lastIndexOf(',') > s.lastIndexOf('.') ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
    } else if (s.includes(',')) {
        const parts = s.split(',');
        s = (parts.length === 2 && parts[1].length <= 4) ? `${parts[0]}.${parts[1]}` : s.replace(/,/g, '');
    }
    const n = parseFloat(s);
    return isFinite(n) ? Math.abs(n) : 0;
};

const normalizeIsoDate = (raw) => {
    if (!raw) return getLocalTodayStr();
    const s = String(raw).trim().split('T')[0].split(' ')[0];
    let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
    if (m) return `${m[1]}-${String(m[2]).padStart(2, '0')}-${String(m[3]).padStart(2, '0')}`;
    m = s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})$/);
    if (m) {
        let y = Number(m[3]);
        if (y < 100) y += (y >= 70 ? 1900 : 2000);
        return `${y}-${String(m[2]).padStart(2, '0')}-${String(m[1]).padStart(2, '0')}`;
    }
    return getLocalTodayStr();
};

const normalizeFingerprintText = (str) => String(str || '').toLowerCase().replace(/\s+/g, ' ').trim();

const PdfScanner = ({ setModalObj, data, updateTreeData, selectedNode, setSelectedNode, fCur, showToast, t }) => {
    const safeT = (key, fallback) => (t && t(key) && t(key) !== key ? t(key) : fallback);
    const baseCurrency = data?.settings?.baseCurrency || 'CHF';

    const [isLoading, setIsLoading] = useState(false);
    const [isLlmProcessing, setIsLlmProcessing] = useState(false);
    const [extractedText, setExtractedText] = useState('');
    const [error, setError] = useState('');

    // States für den Privacy-Review-Schritt
    const [isReviewingText, setIsReviewingText] = useState(false);
    const [sanitizedPagesReview, setSanitizedPagesReview] = useState([]);
    const [activeDicts, setActiveDicts] = useState([]);

    // States für die bearbeitbaren Tabellenzeilen
    const [transactions, setTransactions] = useState([]);
    const [selectedAssetId, setSelectedAssetId] = useState(() => (selectedNode?.type === 'asset' ? selectedNode.id : ''));
    const [showAppliedRows, setShowAppliedRows] = useState(false);

    // Strikte Unterscheidung von Cloud- vs. lokalen Ollama-Modellen (z.B. gpt-oss:20b bleibt lokal!)
    const isOllamaLocal = (id) => String(id || '').includes(':') || String(id || '').toLowerCase().startsWith('gpt-oss');
    const isOpenAI = (id) => !isOllamaLocal(id) && /^(gpt-[4-9]|o[1-9]|chatgpt-)/i.test(String(id || ''));
    const isGemini = (id) => !isOllamaLocal(id) && /^gemini-/i.test(String(id || ''));
    const isClaude = (id) => !isOllamaLocal(id) && /^claude-/i.test(String(id || ''));
    const isCloudModelFn = (id) => isOpenAI(id) || isGemini(id) || isClaude(id);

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
        // Aktuelle Cloud-Modelle (Stand Ende 2026 / 2027-ready)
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

        // Live abgefragte Modelle ergänzen
        liveDiscoveredModels.forEach(m => pushUnique(m.id, m.name));

        return models;
    }, [data?.settings?.aiModels, data?.settings?.aiApiKeys, liveDiscoveredModels, t]);

    const [selectedModel, setSelectedModel] = useState(() => availableModels[0]?.id || 'qwen3-coder:30b');
    const [extractedPages, setExtractedPages] = useState([]);
    const [processingStatus, setProcessingStatus] = useState('');

    // Live-Abruf aktueller Modelle direkt von den konfigurierten Provider-APIs & lokalem Ollama
    const refreshModelsLive = async () => {
        setIsRefreshingModels(true);
        const keys = data?.settings?.aiApiKeys || {};
        const tLocal = safeT('suffixLocal', '(Lokal)');
        const tCloud = safeT('suffixCloud', '(Cloud)');
        const found = [];

        try {
            // 1. Google Gemini Models API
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

            // 2. OpenAI Models API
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

            // 3. Anthropic Models API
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

            // 4. Lokales Ollama (/api/tags)
            try {
                const r = await fetch('http://localhost:11434/api/tags');
                if (r.ok) {
                    const j = await r.json();
                    (j.models || []).forEach(m => found.push({ id: m.name, name: `${m.name} ${tLocal}` }));
                }
            } catch (e) {}

            setLiveDiscoveredModels(found);
            const toastFn = showToast || (typeof window !== 'undefined' && window.showToast);
            if (toastFn) {
                toastFn(
                    found.length > 0
                        ? `${found.length} ${safeT('msgModelsRefreshed', 'aktuelle Modelle live geladen.')}`
                        : safeT('msgModelsRefreshStandard', 'Standard-Modellliste (2026/2027) aktiv.'),
                    'info'
                );
            }
        } finally {
            setIsRefreshingModels(false);
        }
    };

    useEffect(() => {
        if (!availableModels.some(m => m.id === selectedModel) && availableModels.length > 0) {
            setSelectedModel(availableModels[0].id);
        }
    }, [availableModels, selectedModel]);

    const activeBookingCategories = data?.settings?.bookingCategories || {
        'Einzahlung': ['Lohn', 'Dividenden', 'Zinsen', 'Verkauf', 'Mieteinnahmen', 'Umbuchung Eingang', 'Sonstiges'],
        'Auszahlung': ['Steuern', 'Gebühren', 'Lebensmittel', 'Telekommunikation', 'Versicherungen', 'Verkehr', 'Umbuchung Ausgang', 'Sonstiges']
    };
    const availableTypes = Object.keys(activeBookingCategories);

    const getBankAssets = (node) => {
        let assets = [];
        if (node?.type === 'asset') assets.push(node);
        if (node?.children) node.children.forEach(child => { assets = assets.concat(getBankAssets(child)); });
        return assets;
    };

    const allAssetsFlat = useMemo(() => {
        const list = [];
        (data?.banks || []).forEach(b => list.push(...getBankAssets(b)));
        return list;
    }, [data?.banks]);

    // Frequenzbasierte Duplikat-Markierung gegen bereits bestehende Buchungen des Zielkontos (gleiche Tagesbuchungen im PDF blockieren sich niemals gegenseitig!)
    const duplicateFlags = useMemo(() => {
        if (!selectedAssetId || transactions.length === 0) return {};
        const targetAsset = allAssetsFlat.find(a => a.id === selectedAssetId);
        const existingBookings = (targetAsset?.bookings || []).filter(b => !b._isAutoValuation);

        const strictQuota = {};
        const looseQuota = {};
        existingBookings.forEach(b => {
            const amtKey = Math.abs(Number(b.amount || 0)).toFixed(2);
            const looseKey = `${b.date}|${b.type}|${amtKey}`;
            const strictKey = `${looseKey}|${normalizeFingerprintText(b.comment || b.subCategory || '')}`;
            looseQuota[looseKey] = (looseQuota[looseKey] || 0) + 1;
            strictQuota[strictKey] = (strictQuota[strictKey] || 0) + 1;
        });

        const flags = {};
        transactions.forEach((tx, idx) => {
            if (tx.isApplied) return;
            const amtKey = parseAmountSafe(tx.amount).toFixed(2);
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

    // ERWEITERTER SANITIZER (IBAN, AHV, E-Mail, Kartennummern, Adressen, Telefon, Benutzer- & Bankdaten)
    const sanitizePdfText = (rawText) => {
        let safeText = rawText;
        const dict = {};
        let counter = 1;

        // 1. IBANs (CH/EU mit/ohne Leerzeichen)
        safeText = safeText.replace(/\b[A-Z]{2}\d{2}(?:\s?[0-9A-Z]{4}){3,5}(?:\s?[0-9A-Z]{1,4})?\b/gi, safeT('placeholderIban', '[IBAN_ANONYMISIERT]'));

        // 2. Schweizer AHV-Nummern (756.xxxx.xxxx.xx)
        safeText = safeText.replace(/\b756\.\d{4}\.\d{4}\.\d{2}\b/g, safeT('placeholderAhv', '[AHV_ANONYMISIERT]'));

        // 3. E-Mail-Adressen
        safeText = safeText.replace(/([a-zA-Z0-9._-]+@[a-zA-Z0-9._-]+\.[a-zA-Z0-9._-]+)/gi, safeT('placeholderEmail', '[EMAIL_ANONYMISIERT]'));

        // 4. Kreditkarten / Lange Kontonummern (13-16 Ziffern)
        safeText = safeText.replace(/\b(?:\d[ -]*?){13,16}\b/g, safeT('placeholderCard', '[KARTENNUMMER_ANONYMISIERT]'));

        // 5. Adressmuster (Strasse, Weg, Gasse, Matte + Hausnummer)
        safeText = safeText.replace(/\b[A-ZÄÖÜ][a-zA-ZäöüÄÖÜß]+(?:strasse|str\.|weg|gasse|platz|allee|matte)\s+\d+[a-zA-Z]?\b/gi, safeT('placeholderStreet', '[STRASSE_ANONYMISIERT]'));

        // 6. Postleitzahl + Ort (CH/DE/AT)
        safeText = safeText.replace(/\b[1-9]\d{3,4}\s+[A-ZÄÖÜ][a-zA-ZäöüÄÖÜß-]+\b/g, safeT('placeholderZip', '[PLZ_ORT_ANONYMISIERT]'));

        // 7. Postfach
        safeText = safeText.replace(/\bPostfach(?:\s+\d+)?\b/gi, safeT('placeholderPOBox', '[POSTFACH_ANONYMISIERT]'));

        // 8. Telefonnummern
        safeText = safeText.replace(/(?:(?:\+|00)(?:41|49|43)|0\d{1,3})[\s.-]?\d{2,4}[\s.-]?\d{2,4}[\s.-]?\d{2,4}\b/g, safeT('placeholderPhone', '[TELEFON_ANONYMISIERT]'));

        // 9. Benutzerdaten aus Settings
        const userFields = [
            { val: data?.settings?.ownerName || data?.settings?.userName, placeholder: safeT('placeholderUser', '[BENUTZERNAME]') },
            { val: data?.settings?.address, placeholder: safeT('placeholderStreet', '[STRASSE_ANONYMISIERT]') },
            { val: data?.settings?.city, placeholder: safeT('placeholderCity', '[ORT_ANONYMISIERT]') },
            { val: data?.settings?.zip, placeholder: safeT('placeholderZipOnly', '[PLZ_ANONYMISIERT]') }
        ];

        userFields.forEach(field => {
            if (field.val && typeof field.val === 'string' && field.val.trim().length > 2) {
                const escapedVal = field.val.trim().replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&');
                safeText = safeText.replace(new RegExp(escapedVal, 'gi'), field.placeholder);
            }
        });

        // 10. Bank- und Kontonamen aus State
        const placeholderBankStr = safeT('placeholderBank', '[BANK_');
        const placeholderAccountStr = safeT('placeholderAccount', '[KONTO_');

        if (data?.banks) {
            data.banks.forEach(bank => {
                if (bank.name && bank.name.trim().length > 2) {
                    const placeholder = `${placeholderBankStr}${counter++}]`;
                    dict[placeholder] = bank.name;
                    const escapedName = bank.name.trim().replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&');
                    safeText = safeText.replace(new RegExp(escapedName, 'gi'), placeholder);
                }
                const anonymizeNodes = (nodes) => {
                    (nodes || []).forEach(node => {
                        if (node.name && node.name.trim().length > 2) {
                            const placeholder = `${placeholderAccountStr}${counter++}]`;
                            dict[placeholder] = node.name;
                            const escapedName = node.name.trim().replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&');
                            safeText = safeText.replace(new RegExp(escapedName, 'gi'), placeholder);
                        }
                        if (node.children) anonymizeNodes(node.children);
                    });
                };
                if (bank.children) anonymizeNodes(bank.children);
            });
        }

        return { safeText, dict };
    };

    const desanitizeText = (llmJsonString, dict) => {
        let restoredString = llmJsonString;
        Object.entries(dict || {}).forEach(([placeholder, realName]) => {
            const escaped = placeholder.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&');
            restoredString = restoredString.replace(new RegExp(escaped, 'gi'), realName);
        });
        return restoredString;
    };

    const handleFileUpload = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
        if (!isPdf) {
            setError(safeT('pdfInvalid', 'Bitte lade eine gültige PDF-Datei hoch.'));
            return;
        }
        if (typeof window === 'undefined' || !window.pdfjsLib) {
            setError(safeT('pdfLibMissing', 'PDF.js Bibliothek ist nicht geladen. Bitte App neu laden.'));
            return;
        }

        setIsLoading(true);
        setError('');
        setExtractedText('');
        setTransactions([]);
        setExtractedPages([]);
        setIsReviewingText(false);

        try {
            const arrayBuffer = await file.arrayBuffer();
            const pdf = await window.pdfjsLib.getDocument(arrayBuffer).promise;

            const allPagesData = [];
            for (let i = 1; i <= pdf.numPages; i++) {
                const page = await pdf.getPage(i);
                const textContent = await page.getTextContent();
                const viewport = page.getViewport({ scale: 1.0 });
                const validItems = textContent.items.filter(item => item.str.trim().length > 0);
                allPagesData.push({ items: validItems, styles: textContent.styles, pageHeight: viewport.height });
            }

            const stringFrequency = {};
            if (pdf.numPages > 1) {
                allPagesData.forEach(pageData => {
                    const uniqueStringsOnPage = new Set(pageData.items.map(item => item.str.trim()));
                    uniqueStringsOnPage.forEach(str => { stringFrequency[str] = (stringFrequency[str] || 0) + 1; });
                });
            }

            const recurrenceThreshold = Math.ceil(pdf.numPages * 0.6);
            const recurringStrings = new Set(
                Object.entries(stringFrequency).filter(([str, count]) => count >= recurrenceThreshold && str.length > 3).map(([str]) => str)
            );

            let fullText = '';
            const pagesArray = [];
            const lineTolerance = 4;

            allPagesData.forEach((pageData, index) => {
                const lines = [];
                const styles = pageData.styles;
                const pageHeight = pageData.pageHeight;

                pageData.items.forEach(item => {
                    const str = item.str.trim();
                    const x = item.transform[4];
                    const y = item.transform[5];

                    const isHeaderOrFooter = (y > pageHeight * 0.95) || (y < pageHeight * 0.05);
                    if (recurringStrings.has(str) && isHeaderOrFooter) return;

                    const fontInfo = styles[item.fontName];
                    const isBold = fontInfo && ((fontInfo.fontFamily && fontInfo.fontFamily.toLowerCase().includes('bold')) || (fontInfo.name && fontInfo.name.toLowerCase().includes('bold')));

                    const formattedText = isBold ? `**${str}**` : str;
                    const foundLine = lines.find(line => Math.abs(line.y - y) <= lineTolerance);

                    if (foundLine) foundLine.items.push({ x, text: formattedText });
                    else lines.push({ y, items: [{ x, text: formattedText }] });
                });

                lines.sort((a, b) => b.y - a.y);

                const textLines = [];
                for (let i = 0; i < lines.length; i++) {
                    lines[i].items.sort((a, b) => a.x - b.x);

                    let lineText = '';
                    lines[i].items.forEach(item => {
                        const targetPos = Math.max(0, Math.floor(item.x / 4.5));
                        if (targetPos > lineText.length) lineText += ' '.repeat(targetPos - lineText.length);
                        else if (lineText.length > 0) lineText += ' ';
                        lineText += item.text;
                    });

                    if (i > 0 && (lines[i - 1].y - lines[i].y) > 12) {
                        textLines.push('\n' + '-'.repeat(100) + '\n');
                    }
                    textLines.push(lineText);
                }

                const pageText = textLines.join('\n');
                pagesArray.push(pageText);
                fullText += `\n\n=== SEITE ${index + 1} ===\n\n` + pageText;
            });

            if (fullText.trim().length < 20) {
                setError(safeT('pdfNoTextLayer', 'Kein auslesbarer Text im PDF gefunden. Handelt es sich um einen reinen Bild-Scan ohne OCR-Textebene?'));
            } else {
                setExtractedPages(pagesArray);
                setExtractedText(fullText.trim());
            }
        } catch (err) {
            console.error('PDF Parse Fehler:', err);
            setError(safeT('pdfParseError', 'Fehler beim Auslesen des PDFs. Ist es evtl. verschlüsselt oder ein reines Bild ohne Textebene?'));
        } finally {
            setIsLoading(false);
        }
    };

    const prepareAnalysis = () => {
        if (!extractedPages || extractedPages.length === 0) return;

        if (isCloudModelFn(selectedModel)) {
            const preparedPages = [];
            const dicts = [];
            extractedPages.forEach(page => {
                const { safeText, dict } = sanitizePdfText(page);
                preparedPages.push(safeText);
                dicts.push(dict);
            });
            setSanitizedPagesReview(preparedPages);
            setActiveDicts(dicts);
            setIsReviewingText(true);
        } else {
            executeLLMAnalysis(extractedPages, Array(extractedPages.length).fill({}));
        }
    };

    const executeLLMAnalysis = async (pagesToProcess, dictsForPages) => {
        setIsReviewingText(false);
        setIsLlmProcessing(true);
        setError('');

        const isCloudModel = isCloudModelFn(selectedModel);
        const apiKeys = data?.settings?.aiApiKeys || {};

        const categoriesString = Object.entries(activeBookingCategories)
            .map(([type, cats]) => `- ${type}: ${cats.join(', ')}`)
            .join('\n');

        const systemPrompt = `
You are an advanced Swiss & European financial document extraction AI.
The text layout has been spatially reconstructed. Columns are aligned using spaces, exactly like in the original visual PDF.
- Pay close attention to the vertical alignment of amounts under column headers (e.g. "Belastungen" vs "Gutschriften", "Soll" vs "Haben").
- "----------------------------------------------------------------------------------------------------" separates distinct transaction blocks.

CRITICAL RULES:
1. IGNORE TOTALS & BALANCES: Ignore starting/ending balances (Saldo, Übertrag). In batch payments (like "Vergütung" / "Sammelbelastung"), ignore ONLY the summary total line, NEVER drop individual itemized transactions.
2. KEEP MULTIPLE SAME-DAY IDENTICAL TRANSACTIONS: If two separate transactions occur on the same date with the exact same amount (e.g. two SBB tickets or two card payments), you MUST output BOTH entries in the JSON array.
3. NO HALLUCINATIONS: NEVER use words like "Total", "**Total**", "Übertrag", or empty strings as a vendor name.
4. ORPHAN RULE: If a block contains an amount but absolutely NO payee/description, SKIP IT entirely.
5. NUMBERS & DATES: Output "date" strictly as "YYYY-MM-DD" and "amount" as a positive JSON float (convert Swiss 1'234.50 or German 1.234,50 to 1234.50).
6. FOREIGN CURRENCY: Keep only the final deducted/credited amount in account currency (${baseCurrency}).
7. CATEGORIZATION: Choose ONE exact match from Allowed Categories:
${categoriesString}
If none fits, use "Sonstiges".

FINAL OUTPUT:
Output ONLY valid JSON enclosed in markdown code blocks:
\`\`\`json
{
  "transactions": [
    {
      "date": "YYYY-MM-DD",
      "amount": 0.00,
      "vendor": "Cleaned Payee Name",
      "type": "Auszahlung",
      "category": "Sonstiges"
    }
  ]
}
\`\`\`
`;

        let allTransactions = [];

        for (let i = 0; i < pagesToProcess.length; i++) {
            const pageText = pagesToProcess[i];
            const dict = dictsForPages[i] || {};
            if (pageText.trim().length < 50) continue;

            setProcessingStatus(`${safeT('pdfStatusAnalyzePage', 'Analysiere Seite')} ${i + 1} ${safeT('pdfStatusOf', 'von')} ${pagesToProcess.length} ${safeT('pdfStatusWith', 'mit')} ${selectedModel}...`);

            try {
                let rawContent = '';

                if (isOpenAI(selectedModel)) {
                    const openaiBody = {
                        model: selectedModel,
                        messages: [
                            { role: 'system', content: systemPrompt },
                            { role: 'user', content: 'Rechnungstext der aktuellen Seite:\n\n' + pageText }
                        ],
                        response_format: { type: 'json_object' }
                    };
                    // GPT-5/GPT-6/o-Serie lehnen temperature ab (HTTP 400); nur für Legacy-GPT-4 senden
                    if (/^gpt-4/i.test(selectedModel)) {
                        openaiBody.temperature = 0.1;
                    }
                    const response = await fetch('https://api.openai.com/v1/chat/completions', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${apiKeys.openai}` },
                        body: JSON.stringify(openaiBody)
                    });
                    if (!response.ok) {
                        const errData = await response.json().catch(() => ({}));
                        throw new Error(`OpenAI API: ${errData.error?.message || response.statusText}`);
                    }
                    const resData = await response.json();
                    rawContent = resData.choices[0].message.content;

                } else if (isGemini(selectedModel)) {
                    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${selectedModel}:generateContent?key=${apiKeys.gemini}`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            contents: [{ role: 'user', parts: [{ text: systemPrompt + '\n\nRechnungstext:\n\n' + pageText }] }],
                            generationConfig: { responseMimeType: 'application/json' }
                        })
                    });
                    if (!response.ok) {
                        const errData = await response.json().catch(() => ({}));
                        throw new Error(`Google API: ${errData.error?.message || response.statusText || 'Unbekannter Fehler'}`);
                    }
                    const resData = await response.json();
                    rawContent = resData.candidates?.[0]?.content?.parts?.[0]?.text || '';

                } else if (isClaude(selectedModel)) {
                    const response = await fetch('https://api.anthropic.com/v1/messages', {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            'x-api-key': apiKeys.anthropic,
                            'anthropic-version': '2023-06-01',
                            'anthropic-dangerous-direct-browser-access': 'true'
                        },
                        body: JSON.stringify({
                            model: selectedModel,
                            max_tokens: 4096,
                            // Claude 5.x (Sonnet/Haiku/Opus 5.5, Fable 5.2) lehnt temperature mit HTTP 400 ab
                            ...(/claude-3/i.test(selectedModel) ? { temperature: 0.1 } : {}),
                            system: systemPrompt,
                            messages: [{ role: 'user', content: 'Hier ist der Rechnungstext. Bitte extrahiere alle Daten als JSON.\n\n' + pageText }]
                        })
                    });
                    if (!response.ok) {
                        const errData = await response.json().catch(() => ({}));
                        throw new Error(`Anthropic API: ${errData.error?.message || response.statusText}`);
                    }
                    const resData = await response.json();
                    rawContent = resData.content?.[0]?.text || '';

                } else {
                    const estimatedTokens = Math.ceil((systemPrompt.length + pageText.length) / 3) + 1500;
                    const optimizedNumCtx = Math.max(2048, Math.ceil(estimatedTokens / 512) * 512);

                    const response = await fetch('http://localhost:11434/api/chat', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            model: selectedModel,
                            messages: [
                                { role: 'system', content: systemPrompt },
                                { role: 'user', content: 'Rechnungstext der aktuellen Seite:\n\n' + pageText }
                            ],
                            stream: false,
                            options: { temperature: 0.1, num_ctx: optimizedNumCtx }
                        })
                    });
                    if (!response.ok) throw new Error(safeT('pdfErrOllama', 'Lokaler Ollama API Fehler (Läuft Ollama auf localhost:11434?)'));
                    const resData = await response.json();
                    rawContent = resData.message?.content || '';
                }

                if (isCloudModel) {
                    rawContent = desanitizeText(rawContent, dict);
                }

                let jsonStr = '';
                const match = rawContent.match(/[\u0060]{3}(?:json)?\s*(\{[\s\S]*?\})\s*[\u0060]{3}/i);
                if (match) {
                    jsonStr = match[1];
                } else {
                    const start = rawContent.indexOf('{');
                    const end = rawContent.lastIndexOf('}');
                    if (start !== -1 && end !== -1) jsonStr = rawContent.substring(start, end + 1);
                    else throw new Error(safeT('pdfNoJson', 'Kein valides JSON in der Antwort der KI gefunden.'));
                }

                const jsonResult = JSON.parse(jsonStr);
                if (Array.isArray(jsonResult.transactions) && jsonResult.transactions.length > 0) {
                    const mappedTxs = jsonResult.transactions
                        .filter(tx => parseAmountSafe(tx.amount) > 0)
                        .map(tx => {
                            const normalizedType = availableTypes.includes(tx.type)
                                ? tx.type
                                : (String(tx.type || '').toLowerCase().includes('ein') ? 'Einzahlung' : 'Auszahlung');
                            const allowedCats = activeBookingCategories[normalizedType] || ['Sonstiges'];
                            const matchedCat = allowedCats.find(c => c.toLowerCase() === String(tx.category || '').toLowerCase()) || tx.category || 'Sonstiges';
                            return {
                                date: normalizeIsoDate(tx.date),
                                amount: parseAmountSafe(tx.amount),
                                vendor: String(tx.vendor || '').replace(/\*\*/g, '').trim(),
                                type: normalizedType,
                                category: matchedCat,
                                sourceAssetId: '',
                                isApplied: false
                            };
                        });
                    allTransactions = [...allTransactions, ...mappedTxs];
                    setTransactions(allTransactions);
                }
            } catch (err) {
                console.error(`Fehler bei Seite ${i + 1}:`, err);
                setError(`${safeT('pdfErrModelPage', 'Fehler bei Modell')} ${selectedModel} ${safeT('pdfErrOnPage', 'auf Seite')} ${i + 1}: ${err.message}`);
                break;
            }
        }

        if (allTransactions.length === 0 && !error) {
            setError(safeT('pdfNoTransactionsFound', 'Die KI konnte auf den gelesenen Seiten keine Buchungen erkennen.'));
        }
        setProcessingStatus('');
        setIsLlmProcessing(false);
    };

    const handleTransactionChange = (index, field, value) => {
        setTransactions(prev => {
            const updatedTxs = [...prev];
            updatedTxs[index] = { ...updatedTxs[index], [field]: value };
            if (field === 'type') updatedTxs[index].category = '';
            return updatedTxs;
        });
    };

    const handleRemoveTransaction = (index) => {
        setTransactions(prev => prev.filter((_, i) => i !== index));
    };

    const handleAddManualTransaction = () => {
        setTransactions(prev => [
            ...prev,
            {
                date: getLocalTodayStr(),
                amount: 0,
                vendor: '',
                type: 'Auszahlung',
                category: 'Sonstiges',
                sourceAssetId: '',
                isApplied: false
            }
        ]);
    };

    const saveBookingsToAsset = (txsToSave) => {
        if (!selectedAssetId) {
            const msg = safeT('pdfAlertSelectTarget', 'Bitte wähle zuerst oben das Zielkonto aus.');
            if (showToast) showToast(msg, 'warning');
            else alert(msg);
            return false;
        }

        const targetAsset = allAssetsFlat.find(a => a.id === selectedAssetId);
        const mainAssetName = targetAsset?.name || 'Zahlungskonto';
        const isTargetForeign = targetAsset?.currency && targetAsset.currency !== baseCurrency;
        const targetFxRate = isTargetForeign ? (parseFloat(String(targetAsset.exchangeRate || 1).replace(',', '.')) || 1) : 1;

        const accountUpdates = {};
        accountUpdates[selectedAssetId] = [];

        txsToSave.forEach((tx, idx) => {
            const cleanAmt = parseAmountSafe(tx.amount);
            const cleanDate = normalizeIsoDate(tx.date);

            if (tx.category === 'Dividenden' && tx.sourceAssetId) {
                const depotAsset = allAssetsFlat.find(a => a.id === tx.sourceAssetId);
                const depotName = depotAsset?.name || 'Depot';
                const isDepotForeign = depotAsset?.currency && depotAsset.currency !== baseCurrency;
                const depotFxRate = isDepotForeign ? (parseFloat(String(depotAsset.exchangeRate || 1).replace(',', '.')) || 1) : 1;

                accountUpdates[selectedAssetId].push({
                    id: makeUniqueBookingId(`m_${idx}`),
                    date: cleanDate,
                    type: tx.type || 'Einzahlung',
                    subCategory: `Dividende (von ${depotName})`,
                    comment: tx.vendor || '',
                    amount: cleanAmt,
                    bookingExchangeRate: targetFxRate
                });

                if (!accountUpdates[tx.sourceAssetId]) accountUpdates[tx.sourceAssetId] = [];
                accountUpdates[tx.sourceAssetId].push({
                    id: makeUniqueBookingId(`s_${idx}`),
                    date: cleanDate,
                    type: 'Auszahlung',
                    subCategory: `Umbuchung Dividende an ${mainAssetName}`,
                    comment: tx.vendor || '',
                    amount: cleanAmt,
                    bookingExchangeRate: depotFxRate
                });
            } else {
                accountUpdates[selectedAssetId].push({
                    id: makeUniqueBookingId(idx),
                    date: cleanDate,
                    type: tx.type || 'Auszahlung',
                    subCategory: tx.category || 'Sonstiges',
                    comment: tx.vendor || '',
                    amount: cleanAmt,
                    bookingExchangeRate: targetFxRate
                });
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

        if (selectedNode && accountUpdates[selectedNode.id] && setSelectedNode) {
            const getUpdatedNode = (nodes) => {
                for (let i = 0; i < (nodes || []).length; i++) {
                    if (nodes[i].id === selectedNode.id) return nodes[i];
                    if (nodes[i].children) {
                        const r = getUpdatedNode(nodes[i].children);
                        if (r) return r;
                    }
                }
            };
            const refreshed = getUpdatedNode(newBanks);
            if (refreshed) setSelectedNode(refreshed);
        }

        const toastFn = showToast || (typeof window !== 'undefined' && window.showToast);
        if (toastFn) {
            toastFn(`${txsToSave.length} ${safeT('msgImportSuccess', 'Buchung(en) übernommen.')}`, 'success');
        }
        return true;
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

    return (
        <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-md flex items-center justify-center z-[100] p-2 sm:p-6 transition-all duration-300">
            <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl shadow-indigo-500/10 w-full max-w-7xl border border-slate-200/60 dark:border-slate-700/60 overflow-hidden flex flex-col h-[92vh] sm:h-[90vh]">

                {/* Header */}
                <div className="flex flex-wrap justify-between items-center gap-3 px-4 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-gradient-to-r from-slate-50 to-white dark:from-slate-800/80 dark:to-slate-900">
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-indigo-100 dark:bg-indigo-500/20 rounded-xl text-indigo-600 dark:text-indigo-400">
                            <Icon name="FileText" size={20} />
                        </div>
                        <h3 className="font-extrabold text-lg sm:text-xl bg-clip-text text-transparent bg-gradient-to-r from-indigo-600 to-blue-500 dark:from-indigo-400 dark:to-blue-400">
                            {safeT('pdfScannerTitle', 'KI Beleg-Extraktion')}
                        </h3>
                    </div>

                    <div className="flex items-center gap-2.5">
                        <div className="flex items-center gap-2 bg-slate-100 dark:bg-slate-950 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 shadow-inner">
                            <Icon name="Cpu" size={14} className="text-slate-400 shrink-0" />
                            <select
                                value={selectedModel}
                                onChange={(e) => setSelectedModel(e.target.value)}
                                className="text-xs bg-transparent border-none outline-none font-bold text-slate-600 dark:text-slate-300 max-w-[230px] cursor-pointer focus:ring-0"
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
                        <button onClick={() => setModalObj(null)} className="text-gray-400 hover:text-slate-800 dark:hover:text-white cursor-pointer">
                            <Icon name="X" size={22} />
                        </button>
                    </div>
                </div>

                <div className="p-4 sm:p-6 overflow-y-auto flex-1 bg-slate-50/50 dark:bg-slate-900/50">
                    {/* 1. UPLOAD STATE */}
                    {!extractedText && !isLoading && !isReviewingText && (
                        <div className="h-full flex items-center justify-center min-h-[380px]">
                            <label className="group cursor-pointer flex flex-col items-center justify-center w-full max-w-2xl p-10 sm:p-16 bg-white dark:bg-slate-900 border-2 border-dashed border-indigo-200 dark:border-indigo-500/30 rounded-3xl hover:border-indigo-500 dark:hover:border-indigo-400 hover:bg-indigo-50/50 dark:hover:bg-indigo-900/10 transition-all duration-300 shadow-sm hover:shadow-xl">
                                <div className="w-20 h-20 mb-5 rounded-full bg-indigo-100 dark:bg-indigo-500/20 flex items-center justify-center group-hover:scale-110 transition-all duration-300">
                                    <Icon name="Upload" size={34} className="text-indigo-600 dark:text-indigo-400" />
                                </div>
                                <span className="font-extrabold text-slate-700 dark:text-slate-200 text-xl sm:text-2xl mb-2 text-center">{safeT('pdfUploadBox', 'PDF hier ablegen')}</span>
                                <span className="text-slate-500 dark:text-slate-400 text-sm font-medium text-center">{safeT('pdfUploadSub', 'Klicken, um Kontoauszüge, Kreditkarten- oder Dividendenbelege auszuwählen')}</span>
                                <input type="file" accept=".pdf,application/pdf" className="hidden" onChange={handleFileUpload} />
                            </label>
                        </div>
                    )}

                    {/* 2. LOADING STATE */}
                    {(isLoading || isLlmProcessing) && (
                        <div className="h-full flex flex-col items-center justify-center min-h-[380px] space-y-6">
                            <div className="relative">
                                <div className="absolute inset-0 bg-indigo-400 rounded-full blur-xl opacity-20 animate-pulse"></div>
                                <div className="w-24 h-24 bg-white dark:bg-slate-800 rounded-2xl shadow-xl flex items-center justify-center relative z-10 border border-slate-100 dark:border-slate-700">
                                    <Icon name={isLoading ? 'FileText' : 'Sparkles'} size={40} className={isLoading ? 'text-blue-500 animate-pulse' : 'text-purple-500 animate-pulse'} />
                                </div>
                            </div>
                            <div className="text-center space-y-2">
                                <h4 className="text-xl font-bold text-slate-800 dark:text-slate-100">
                                    {isLoading ? safeT('pdfLoading', 'Lese PDF-Strukturen...') : safeT('pdfAiAnalyzing', 'KI analysiert Buchungen...')}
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

                    {/* ERROR STATE */}
                    {error && (
                        <div className="mb-5 p-4 bg-red-50 dark:bg-red-500/10 border-l-4 border-red-500 rounded-r-xl shadow-sm flex items-start gap-3">
                            <Icon name="AlertTriangle" size={18} className="text-red-500 mt-0.5 shrink-0" />
                            <div>
                                <h4 className="font-bold text-sm text-red-800 dark:text-red-400">{safeT('pdfErrorTitle', 'Verarbeitungsfehler')}</h4>
                                <p className="text-xs sm:text-sm text-red-700 dark:text-red-300 mt-0.5">{error}</p>
                            </div>
                        </div>
                    )}

                    {/* 3. PRIVACY REVIEW STATE (EDITIERBAR) */}
                    {isReviewingText && (
                        <div className="h-full flex flex-col max-w-4xl mx-auto">
                            <div className="mb-5 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-700/50 rounded-2xl p-4 sm:p-5 flex gap-3.5">
                                <div className="text-yellow-600 dark:text-yellow-500 mt-0.5 shrink-0"><Icon name="Shield" size={22} /></div>
                                <div>
                                    <h4 className="font-bold text-yellow-800 dark:text-yellow-400 text-base sm:text-lg mb-1">
                                        {safeT('pdfReviewTitle', 'Privatsphäre-Prüfung vor Cloud-Versand')}
                                    </h4>
                                    <p className="text-xs sm:text-sm text-yellow-700 dark:text-yellow-300">
                                        {safeT('pdfReviewDesc', 'Du hast ein Cloud-Modell ausgewählt. IBANs, AHV-Nummern, Banknamen und Adressen wurden automatisch maskiert. Du kannst den Text manuell nachbearbeiten, bevor er gesendet wird.')}
                                    </p>
                                </div>
                            </div>

                            <div className="flex-1 flex flex-col rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 shadow-lg bg-slate-900 min-h-[280px]">
                                <div className="flex items-center justify-between px-4 py-2.5 bg-slate-800 border-b border-slate-700">
                                    <span className="text-xs font-mono font-medium text-slate-400 flex items-center gap-2">
                                        <Icon name="Edit" size={12} /> sanitized_payload.txt (editierbar)
                                    </span>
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
                                                className="w-full min-h-[220px] bg-slate-950 border border-slate-700 rounded-xl p-3 font-mono text-[11px] leading-relaxed text-emerald-400/90 focus:border-indigo-500 outline-none resize-y custom-scrollbar"
                                                spellCheck="false"
                                            />
                                        </div>
                                    ))}
                                </div>
                            </div>

                            <div className="mt-5 flex justify-end gap-3 shrink-0">
                                <button
                                    onClick={() => { setIsReviewingText(false); setExtractedText(''); }}
                                    className="px-5 py-2 rounded-xl text-slate-600 dark:text-slate-300 font-bold border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                                >
                                    {safeT('btnCancel', 'Abbrechen')}
                                </button>
                                <button
                                    onClick={() => executeLLMAnalysis(sanitizedPagesReview, activeDicts)}
                                    className="bg-indigo-600 hover:bg-indigo-500 text-white px-7 py-2 rounded-xl font-bold shadow-lg transition-all flex items-center gap-2 cursor-pointer"
                                >
                                    <Icon name="Send" size={15} /> {safeT('pdfBtnRelease', 'Daten freigeben & analysieren')}
                                </button>
                            </div>
                        </div>
                    )}

                    {/* 4. READY TO ANALYZE STATE */}
                    {extractedText && !isLoading && !isLlmProcessing && !isReviewingText && transactions.length === 0 && (
                        <div className="h-full flex items-center justify-center">
                            <div className="text-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 rounded-3xl shadow-xl max-w-lg">
                                <div className="w-20 h-20 mx-auto mb-5 bg-indigo-50 dark:bg-indigo-500/10 rounded-full flex items-center justify-center">
                                    <Icon name="FileText" size={32} className="text-indigo-600 dark:text-indigo-400" />
                                </div>
                                <h3 className="text-xl font-bold text-slate-800 dark:text-slate-100 mb-2">{safeT('pdfReadSuccess', 'PDF erfolgreich gelesen')}</h3>
                                <p className="text-slate-500 dark:text-slate-400 text-sm mb-7">
                                    {safeT('pdfReadPages_1', 'Das Dokument hat ')} {extractedPages.length} {safeT('pdfReadPages_2', ' Seiten. Klicke auf den Button, um die Daten ')}
                                    {isCloudModelFn(selectedModel)
                                        ? safeT('pdfCloudPrepare', 'anonymisiert für den Cloud-Versand vorzubereiten')
                                        : safeT('pdfLocalAnalyze', 'mit der lokalen KI (Ollama) zu analysieren')}.
                                </p>
                                <div className="flex gap-2.5">
                                    <button
                                        onClick={() => { setExtractedText(''); setExtractedPages([]); setError(''); }}
                                        className="px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 font-bold text-sm text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                                    >
                                        {safeT('btnBack', 'Zurück')}
                                    </button>
                                    <button
                                        onClick={prepareAnalysis}
                                        className="flex-1 bg-gradient-to-r from-indigo-600 to-blue-500 hover:from-indigo-500 hover:to-blue-400 text-white font-bold px-6 py-3 rounded-xl shadow-lg transition-all flex justify-center items-center gap-2 cursor-pointer"
                                    >
                                        <Icon name="Sparkles" size={18} /> {safeT('pdfBtnStart', 'Analyse starten')}
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* 5. FINISHED TRANSACTIONS STATE */}
                    {transactions.length > 0 && !isLoading && !isLlmProcessing && !isReviewingText && (
                        <div className="grid grid-cols-1 lg:grid-cols-4 gap-5 h-full">
                            {/* Raw Data Sidebar */}
                            <div className="lg:col-span-1 flex flex-col h-[64vh]">
                                <h4 className="font-bold text-xs text-slate-400 uppercase tracking-wider mb-2.5 flex items-center gap-2">
                                    <Icon name="Code" size={14} /> {safeT('pdfRawText', 'PDF Rohtext')}
                                </h4>
                                <div className="flex-1 flex flex-col rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-900">
                                    <div className="flex items-center justify-between px-4 py-2.5 bg-slate-800 border-b border-slate-700">
                                        <div className="flex items-center gap-1.5">
                                            <div className="w-2.5 h-2.5 rounded-full bg-red-500/80"></div>
                                            <div className="w-2.5 h-2.5 rounded-full bg-yellow-500/80"></div>
                                            <div className="w-2.5 h-2.5 rounded-full bg-green-500/80"></div>
                                        </div>
                                        <span className="text-[10px] font-mono text-slate-500">raw_data.txt</span>
                                    </div>
                                    <div className="p-3.5 overflow-y-auto whitespace-pre-wrap font-mono text-[10px] leading-relaxed text-emerald-400/80 flex-1 custom-scrollbar">
                                        {extractedText}
                                    </div>
                                </div>
                            </div>

                            {/* Table Area */}
                            <div className="lg:col-span-3 flex flex-col h-[64vh]">
                                <div className="mb-3.5 p-3.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm flex flex-wrap items-center justify-between gap-3">
                                    <div className="flex items-center gap-3">
                                        <div className="p-2 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                                            <Icon name="Target" size={18} className="text-blue-600 dark:text-blue-400" />
                                        </div>
                                        <div className="flex flex-col">
                                            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-0.5">
                                                {safeT('pdfTargetAccount', 'Ziel-Konto auswählen')}
                                            </label>
                                            <select
                                                className="text-xs sm:text-sm py-1.5 px-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg outline-none font-bold text-slate-800 dark:text-slate-100 focus:ring-2 focus:ring-blue-500/50 min-w-[220px]"
                                                value={selectedAssetId}
                                                onChange={e => setSelectedAssetId(e.target.value)}
                                            >
                                                <option value="">{safeT('pdfSelectPrompt', '-- Bitte wählen --')}</option>
                                                {(data?.banks || []).map(bank => {
                                                    const bankAssets = getBankAssets(bank);
                                                    if (bankAssets.length === 0) return null;
                                                    return (
                                                        <optgroup key={bank.id} label={bank.name}>
                                                            {bankAssets.map(asset => (
                                                                <option key={asset.id} value={asset.id}>{asset.name} ({asset.currency})</option>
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
                                            onClick={handleAddManualTransaction}
                                            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1 cursor-pointer"
                                        >
                                            <Icon name="Plus" size={13} /> {safeT('btnAddRow', 'Zeile')}
                                        </button>

                                        {appliedCount > 0 && (
                                            <button
                                                type="button"
                                                onClick={() => setShowAppliedRows(v => !v)}
                                                className="px-3 py-2 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-xs font-bold text-emerald-700 dark:text-emerald-300 cursor-pointer"
                                            >
                                                {showAppliedRows ? safeT('btnHideApplied', 'Übernommene ausblenden') : `${appliedCount} ${safeT('labelAppliedCount', 'übernommen')}`}
                                            </button>
                                        )}

                                        {pendingCount > 0 && selectedAssetId && (
                                            <button
                                                type="button"
                                                onClick={applyAllTransactions}
                                                className="bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-white text-xs sm:text-sm font-bold px-5 py-2 rounded-xl shadow-md transition-all flex items-center gap-2 cursor-pointer"
                                            >
                                                <Icon name="Save" size={15} />
                                                {safeT('pdfTakeoverAll', 'Alle übernehmen')} ({pendingCount})
                                            </button>
                                        )}
                                    </div>
                                </div>

                                {pendingCount === 0 && !showAppliedRows ? (
                                    <div className="flex-1 bg-indigo-50/50 dark:bg-indigo-900/10 border-2 border-dashed border-indigo-200 dark:border-indigo-800/50 rounded-3xl flex flex-col items-center justify-center text-center p-8">
                                        <div className="w-16 h-16 mb-3 bg-white dark:bg-slate-800 rounded-full shadow-sm flex items-center justify-center">
                                            <Icon name="CheckCircle" size={34} className="text-emerald-500" />
                                        </div>
                                        <h4 className="text-lg font-bold text-slate-700 dark:text-slate-200 mb-1.5">{safeT('pdfAllDone', 'Alles erledigt!')}</h4>
                                        <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mb-5">
                                            {safeT('pdfNoMoreBookings', 'Alle erkannten Buchungen wurden übernommen. Du kannst ein neues PDF hochladen.')}
                                        </p>
                                        <button
                                            onClick={() => { setTransactions([]); setExtractedText(''); setExtractedPages([]); }}
                                            className="bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-700 hover:bg-indigo-50 px-5 py-2.5 rounded-xl font-bold shadow-sm transition-all flex items-center gap-2 cursor-pointer"
                                        >
                                            <Icon name="RefreshCw" size={15} /> {safeT('pdfRepeatAnalysis', 'Neue Datei')}
                                        </button>
                                    </div>
                                ) : (
                                    <div className="flex-1 border border-slate-200 dark:border-slate-700/60 rounded-2xl overflow-hidden bg-white dark:bg-slate-900 shadow-sm flex flex-col">
                                        <div className="overflow-auto flex-1 custom-scrollbar">
                                            <table className="w-full text-left text-xs sm:text-sm border-collapse">
                                                <thead className="bg-slate-50/90 dark:bg-slate-800/90 backdrop-blur-sm border-b border-slate-200 dark:border-slate-700 sticky top-0 z-10 text-[11px] uppercase text-slate-400">
                                                    <tr>
                                                        <th className="px-3 py-3 font-bold">{safeT('pdfColDate', 'Datum')}</th>
                                                        <th className="px-3 py-3 font-bold">{safeT('pdfColDesc', 'Beschreibung')}</th>
                                                        <th className="px-3 py-3 font-bold">{safeT('pdfColTypeCat', 'Typ & Kategorie')}</th>
                                                        <th className="px-3 py-3 font-bold text-right">{safeT('pdfColAmount', 'Betrag')}</th>
                                                        <th className="px-3 py-3 font-bold text-center w-24">{safeT('pdfColAction', 'Aktion')}</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/50">
                                                    {transactions.map((tx, idx) => {
                                                        if (tx.isApplied && !showAppliedRows) return null;
                                                        const isDeposit = tx.type === 'Einzahlung';
                                                        const availableSubCats = activeBookingCategories[tx.type] || [];
                                                        const dupFlag = duplicateFlags[idx];

                                                        return (
                                                            <tr key={idx} className={`transition-colors ${tx.isApplied ? 'bg-emerald-50/40 dark:bg-emerald-900/15 opacity-65' : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/30'}`}>
                                                                <td className="px-3 py-3 align-top">
                                                                    <input
                                                                        type="date"
                                                                        disabled={tx.isApplied}
                                                                        className="bg-slate-100 dark:bg-slate-800/60 border border-transparent focus:border-indigo-400 rounded-lg px-2 py-1.5 w-[124px] text-xs font-mono text-slate-700 dark:text-slate-200 outline-none"
                                                                        value={tx.date || ''}
                                                                        onChange={(e) => handleTransactionChange(idx, 'date', e.target.value)}
                                                                    />
                                                                </td>
                                                                <td className="px-3 py-3 align-top">
                                                                    <div className="flex items-center gap-1.5">
                                                                        <input
                                                                            type="text"
                                                                            disabled={tx.isApplied}
                                                                            className="bg-slate-100 dark:bg-slate-800/60 border border-transparent focus:border-indigo-400 rounded-lg px-2.5 py-1.5 w-full text-xs font-bold text-slate-800 dark:text-slate-200 outline-none"
                                                                            value={tx.vendor || ''}
                                                                            onChange={(e) => handleTransactionChange(idx, 'vendor', e.target.value)}
                                                                            placeholder={safeT('pdfPlaceholderDesc', 'Händler / Beschreibung')}
                                                                        />
                                                                        {dupFlag === 'exact' && (
                                                                            <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300 shrink-0" title={safeT('wizDupExactTooltip', 'Exakt identische Buchung existiert bereits im Zielkonto')}>
                                                                                DUP
                                                                            </span>
                                                                        )}
                                                                        {dupFlag === 'possible' && (
                                                                            <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300 shrink-0" title={safeT('wizDupPossibleTooltip', 'Gleicher Tag & Betrag bereits im Konto (anderer Text)')}>
                                                                                ≈
                                                                            </span>
                                                                        )}
                                                                    </div>
                                                                </td>
                                                                <td className="px-3 py-3 align-top">
                                                                    <div className="flex flex-col gap-1.5">
                                                                        <div className="flex gap-1.5">
                                                                            <select
                                                                                disabled={tx.isApplied}
                                                                                className={`bg-white dark:bg-slate-800 border rounded-lg px-2 py-1.5 text-xs font-bold outline-none ${isDeposit ? 'border-emerald-200 text-emerald-700 dark:border-emerald-900 dark:text-emerald-400' : 'border-rose-200 text-rose-700 dark:border-rose-900 dark:text-rose-400'}`}
                                                                                value={tx.type || ''}
                                                                                onChange={(e) => handleTransactionChange(idx, 'type', e.target.value)}
                                                                            >
                                                                                {availableTypes.map(typeOpt => <option key={typeOpt} value={typeOpt}>{typeOpt}</option>)}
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

                                                                        {tx.category === 'Dividenden' && (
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
                                                                <td className="px-3 py-3 text-right align-top">
                                                                    <input
                                                                        type="number"
                                                                        step="any"
                                                                        disabled={tx.isApplied}
                                                                        className={`bg-slate-100 dark:bg-slate-800/60 border border-transparent focus:border-indigo-400 rounded-lg px-2.5 py-1.5 w-[105px] text-right text-xs sm:text-sm font-mono font-black outline-none ${isDeposit ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-800 dark:text-slate-200'}`}
                                                                        value={tx.amount ?? ''}
                                                                        onChange={(e) => handleTransactionChange(idx, 'amount', e.target.value)}
                                                                    />
                                                                </td>
                                                                <td className="px-3 py-3 text-center align-top">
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
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                </div>

                <div className="px-6 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80 flex justify-end shrink-0 rounded-b-3xl">
                    <button
                        onClick={() => setModalObj(null)}
                        className="px-6 py-2 rounded-xl text-slate-600 dark:text-slate-300 font-bold hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors cursor-pointer"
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
