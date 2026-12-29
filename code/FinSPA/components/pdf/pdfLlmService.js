// FinSPA/components/pdf/pdfLlmService.js
// LLM routing (Ollama, Gemini, OpenAI, Anthropic), multimodal Vision support,
// robust JSON parsing (including <think>...</think> stripping), and domain prompts.

const isOllamaLocal = (id) => String(id || '').includes(':') || String(id || '').toLowerCase().startsWith('gpt-oss');
const isOpenAI = (id) => !isOllamaLocal(id) && /^(gpt-[4-9]|o[1-9]|chatgpt-)/i.test(String(id || ''));
const isGemini = (id) => !isOllamaLocal(id) && /^gemini-/i.test(String(id || ''));
const isClaude = (id) => !isOllamaLocal(id) && /^claude-/i.test(String(id || ''));
const isCloudModelFn = (id) => isOpenAI(id) || isGemini(id) || isClaude(id);

const isLikelyVisionModel = (id) => {
    const s = String(id || '').toLowerCase();
    if (!s) return false;
    if (isGemini(s) || isOpenAI(s) || isClaude(s)) return true;
    // Local Ollama multimodal vision models
    return /(vl|vision|llava|bakllava|moondream|minicpm-v|gemma3|gemma-3|llama4|pixtral|mistral-small3\.1|granite.*vision|internvl|cogvlm)/i.test(s);
};

const stripReasoningBlocks = (raw) => {
    let cleaned = String(raw || '');
    // Remove complete <think>...</think> and <reasoning>...</reasoning> blocks (e.g. qwen3, deepseek-r1)
    cleaned = cleaned.replace(/<think\b[^>]*>[\s\S]*?<\/think>/gi, '');
    cleaned = cleaned.replace(/<reasoning\b[^>]*>[\s\S]*?<\/reasoning>/gi, '');
    // Handle edge case of unclosed <think> tag before a fenced JSON block
    if (/<think\b[^>]*>/i.test(cleaned)) {
        const fenceIdx = cleaned.search(/```(?:json)?/i);
        if (fenceIdx !== -1) {
            cleaned = cleaned.slice(fenceIdx);
        } else {
            cleaned = cleaned.replace(/<think\b[^>]*>/gi, '');
        }
    }
    return cleaned.trim();
};

const extractBalancedJsonObject = (text) => {
    const s = String(text || '');
    let depth = 0;
    let inString = false;
    let escapeNext = false;
    let startIdx = -1;
    let lastValidCandidate = '';

    for (let i = 0; i < s.length; i++) {
        const ch = s[i];
        if (escapeNext) {
            escapeNext = false;
            continue;
        }
        if (inString) {
            if (ch === '\\') escapeNext = true;
            else if (ch === '"') inString = false;
            continue;
        }
        if (ch === '"') {
            inString = true;
            continue;
        }
        if (ch === '{') {
            if (depth === 0) startIdx = i;
            depth++;
        } else if (ch === '}') {
            if (depth > 0) {
                depth--;
                if (depth === 0 && startIdx !== -1) {
                    const candidate = s.slice(startIdx, i + 1);
                    try {
                        JSON.parse(candidate);
                        lastValidCandidate = candidate;
                    } catch (e) {
                        // Keep scanning in case a later balanced object is the real JSON payload
                    }
                    startIdx = -1;
                }
            }
        }
    }
    return lastValidCandidate;
};

const sanitizeLlmJson = (obj) => {
    const guard = (typeof window !== 'undefined' && window.FinBundleSecurityGuard) || null;
    if (guard && typeof guard.sanitizePdfExtraction === 'function' && obj && typeof obj === 'object') {
        const res = guard.sanitizePdfExtraction(obj);
        if (res.blockedCount > 0 && typeof window !== 'undefined' && typeof window.showToast === 'function') {
            window.showToast(`PDF-KI Security-Shield: ${res.blockedCount} verdächtige(s) Element(e) aus KI-Antwort entfernt`, 'warning');
        }
        return res.sanitized;
    }
    return obj;
};

const parseJsonFromLlm = (rawContent, safeT) => {
    const _t = safeT || ((_, fb) => fb);
    const cleaned = stripReasoningBlocks(rawContent);

    // 1. Try fenced markdown ```json ... ``` blocks (prefer last valid block)
    const fenceRegex = /```(?:json)?\s*([\s\S]*?)\s*```/gi;
    let fenceMatch;
    const fencedBlocks = [];
    while ((fenceMatch = fenceRegex.exec(cleaned)) !== null) {
        if (fenceMatch[1] && fenceMatch[1].trim()) {
            fencedBlocks.push(fenceMatch[1].trim());
        }
    }

    for (let i = fencedBlocks.length - 1; i >= 0; i--) {
        try {
            return sanitizeLlmJson(JSON.parse(fencedBlocks[i]));
        } catch (e) {
            const inner = extractBalancedJsonObject(fencedBlocks[i]);
            if (inner) return sanitizeLlmJson(JSON.parse(inner));
        }
    }

    // 2. Direct JSON parse if whole cleaned string is JSON
    try {
        return sanitizeLlmJson(JSON.parse(cleaned));
    } catch (e) {}

    // 3. Balanced top-level JSON object scanner
    const balanced = extractBalancedJsonObject(cleaned);
    if (balanced) {
        return sanitizeLlmJson(JSON.parse(balanced));
    }

    // 4. Final fallback: first { to last }
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start !== -1 && end !== -1 && end > start) {
        return sanitizeLlmJson(JSON.parse(cleaned.substring(start, end + 1)));
    }

    throw new Error(_t('pdfNoJson', 'Kein valides JSON in der Antwort der KI gefunden.'));
};

const extractBase64Parts = (dataUrl, fallbackMime = 'image/png') => {
    const s = String(dataUrl || '');
    const m = s.match(/^data:([^;]+);base64,([\s\S]+)$/);
    if (m) {
        return { mimeType: m[1] || fallbackMime, base64: m[2] };
    }
    return { mimeType: fallbackMime, base64: s };
};

const buildPensionSystemPrompt = (profile, activeBookingCategories, baseCurrency, isVisionMode = false) => {
    const is3a = profile === 'pension_3a';
    const categoriesString = Object.entries(activeBookingCategories || {})
        .map(([type, cats]) => `- ${type}: ${(cats || []).join(', ')}`)
        .join('\n');

    const visionAddendum = isVisionMode
        ? `\nVISION INPUT NOTE:
- You are inspecting direct page images of a Swiss/European pension certificate or statement.
- Black solid rectangles are intentional privacy redactions (PII blackout) — ignore them completely and never guess redacted names/AHV numbers.
- Read multi-column tables carefully by following visual rows and column headers.\n`
        : '';

    return `
You are an expert Swiss & European pension, insurance, and financial document extraction AI (DE/FR/IT/EN).
You analyze ${is3a ? 'Pillar 3a / 3b retirement & insurance statements (Bank, VIAC, frankly, finpension, Insurers)' : 'Swiss 2nd Pillar Pension Fund Certificates (Pensionskassenausweis, Vorsorgeausweis, BVG/LPP, 1e-Plan, Freizügigkeitsausweis)'}.
${visionAddendum}
IMPORTANT: Structural formats vary MASSIVELY across pension funds, banks, collective foundations (Sammelstiftungen), and insurance companies!

CRITICAL DOMAIN RULES:
1. CURRENT CAPITAL vs. PROJECTED CAPITAL (NEVER CONFUSE!):
   - "totalCapital" MUST be the ACTUAL CURRENT capital at the certificate date ("asOfDate") — e.g. "Vorhandenes Altersguthaben", "Sparguthaben per ...", "Austrittsleistung", "Freizügigkeitsleistung", "Avoir de vieillesse actuel", "Endsaldo", "Rückkaufswert".
   - NEVER put projected retirement capital at age 60-65 into "totalCapital"! Put that into "projectedCapitalAtRetirement".
2. BVG SHADOW ACCOUNTING (ANTI-DOUBLE-COUNTING):
   - Many Swiss insurers/funds list "Altersguthaben total: 250'000" AND "davon BVG-Altersguthaben (obligatorisch): 140'000". Here 140'000 is a SUBSET, NOT additive!
   - Set totalCapital = 250000, mandatoryBvgCapital = 140000, extraMandatoryCapital = 110000.
   - Only add separate pots when the statement explicitly lists distinct additive accounts (e.g. Basisplan + Zusatzkonto / 1e-Kaderplan / Vorfinanzierungskonto); put separate extra pots in "additionalAccountsCapital" and explain in "extractionNotes".
3. HISTORICAL MOVEMENTS vs. FUTURE PLANS:
   - Include in "transactions" ONLY actually executed/credited movements shown on the document (e.g. Zinsgutschrift, Sparbeiträge des Jahres, Freiwilliger PK-Einkauf, Freizügigkeitseinlage, WEF-Vorbezug, 3a-Einzahlung, Performance/Wertanpassung, tatsächlich belastete Verwaltungsgebühren).
   - Do NOT put future/recurring monthly or annual contribution plans into "transactions" — put those in "annualEmployeeContribution" and "annualEmployerContribution".
   - For "Wertanpassung" (e.g. 1e-Plan or 3a fund performance), preserve negative sign if it was a market loss!
   - For all other booking types, output positive "amount" and choose the matching FinBundle "type" from:
     Einzahlung | Auszahlung | Zinszahlung | Wertanpassung | Gebühr | Kauf | Verkauf | Dividende | Umbuchung.
4. ZERO PII IN OUTPUT:
   - NEVER output personal names, AHV numbers, birth dates, addresses, policy numbers, or employer names in any JSON field! Keep "vendor" and "extractionNotes" strictly financial and anonymous.
5. NUMBERS & DATES:
   - Convert Swiss 1'234.50 or German 1.234,50 to pure JSON numbers (1234.5). Use null for missing metrics (never invent values!).
   - Dates strictly as "YYYY-MM-DD".

Allowed Booking Types & Categories:
${categoriesString}

OUTPUT ONLY valid JSON inside a markdown code block:
\`\`\`json
{
  "pensionSummary": {
    "asOfDate": "YYYY-MM-DD",
    "planType": "obligatory_extra | bvg_only | 1e_plan | vested_benefits | pillar_3a | pillar_3b | mixed",
    "currency": "${baseCurrency}",
    "totalCapital": 0.00,
    "mandatoryBvgCapital": null,
    "extraMandatoryCapital": null,
    "additionalAccountsCapital": null,
    "maxBuyInPotential": null,
    "wefWithdrawalAmount": null,
    "projectedCapitalAtRetirement": null,
    "projectedAnnualPension": null,
    "projectedMonthlyPension": null,
    "conversionRatePct": null,
    "interestRatePct": null,
    "retirementAge": 65,
    "annualEmployeeContribution": null,
    "annualEmployerContribution": null,
    "insuredSalary": null,
    "extractionNotes": "Short neutral note on this institute's structure",
    "warnings": []
  },
  "transactions": [
    {
      "date": "YYYY-MM-DD",
      "amount": 0.00,
      "vendor": "Neutral booking description",
      "type": "Einzahlung | Zinszahlung | Wertanpassung | Auszahlung | Gebühr | Kauf | Verkauf | Dividende",
      "category": "Matching category",
      "shares": null,
      "price": null,
      "exchangeRate": null
    }
  ]
}
\`\`\`
`;
};

const buildStandardSystemPrompt = (profile, activeBookingCategories, baseCurrency, isVisionMode = false) => {
    const isSecurities = profile === 'securities';
    const categoriesString = Object.entries(activeBookingCategories || {})
        .map(([type, cats]) => `- ${type}: ${(cats || []).join(', ')}`)
        .join('\n');

    const layoutIntro = isVisionMode
        ? `You are inspecting direct page images of a Swiss/European bank statement, credit card bill, or securities slip.
- Solid black rectangles are intentional privacy redactions (PII blackout) — ignore them completely and never guess redacted names/IBANs.
- Follow visual columns carefully (e.g. "Belastungen" vs "Gutschriften", "Soll" vs "Haben").`
        : `The text layout has been spatially reconstructed. Columns are aligned using spaces, exactly like in the original visual PDF.
- Pay close attention to the vertical alignment of amounts under column headers (e.g. "Belastungen" vs "Gutschriften", "Soll" vs "Haben").
- "----------------------------------------------------------------------------------------------------" separates distinct transaction blocks.`;

    return `
You are an advanced Swiss & European financial document extraction AI.
${layoutIntro}

CRITICAL RULES:
1. IGNORE TOTALS & BALANCES: Ignore starting/ending balances (Saldo, Übertrag). In batch payments (like "Vergütung" / "Sammelbelastung"), ignore ONLY the summary total line, NEVER drop individual itemized transactions.
2. KEEP MULTIPLE SAME-DAY IDENTICAL TRANSACTIONS: If two separate transactions occur on the same date with the exact same amount, you MUST output BOTH entries.
3. NO HALLUCINATIONS: NEVER use words like "Total", "**Total**", "Übertrag", or empty strings as a vendor name.
4. ORPHAN RULE: If a block contains an amount but absolutely NO payee/description, SKIP IT entirely.
5. NUMBERS & DATES: Output "date" strictly as "YYYY-MM-DD" and "amount" as JSON float (Swiss 1'234.50 or German 1.234,50 -> 1234.50). For "Wertanpassung", negative values are allowed; for all other types use positive numbers.
6. SUPPORTED TYPES: Use the exact matching type from:
   Einzahlung, Auszahlung, Kauf, Verkauf, Dividende, Zinszahlung, Wertanpassung, Gebühr, Abzahlung, Schulderhöhung, Umbuchung, Split.
${isSecurities ? '7. SECURITIES DETAILS: Extract "shares" (Stückzahl), "price" (Kurs), and "exchangeRate" (Wechselkurs) whenever present. If separate fees/brokerage/stamp duty (Courtage, Stempelsteuer, Quellensteuer) are charged, optionally emit a separate "Gebühr" entry or note it clearly.' : `7. FOREIGN CURRENCY: Keep only the final deducted/credited amount in account currency (${baseCurrency}).`}
8. CATEGORIZATION: Choose ONE exact match from Allowed Categories:
${categoriesString}
If none fits, use "Sonstiges".
9. ZERO PII: Never invent or leak personal names/IBANs/AHV numbers.

FINAL OUTPUT:
Output ONLY valid JSON enclosed in markdown code blocks:
\`\`\`json
{
  "transactions": [
    {
      "date": "YYYY-MM-DD",
      "amount": 0.00,
      "vendor": "Cleaned Payee / Security / Description",
      "type": "Auszahlung",
      "category": "Sonstiges",
      "shares": null,
      "price": null,
      "exchangeRate": null
    }
  ]
}
\`\`\`
`;
};

const callSelectedModel = async ({ modelId, apiKeys = {}, systemPrompt, userContent, images = [], safeT }) => {
    const _t = safeT || ((_, fb) => fb);
    const hasImages = Array.isArray(images) && images.length > 0;

    if (isOpenAI(modelId)) {
        if (!apiKeys.openai) throw new Error(_t('pdfErrMissingOpenAiKey', 'Kein OpenAI API-Key konfiguriert.'));
        const userMessageContent = hasImages
            ? [
                { type: 'text', text: userContent },
                ...images.map((img) => ({
                    type: 'image_url',
                    image_url: { url: img.dataUrl, detail: 'high' }
                }))
            ]
            : userContent;

        const openaiBody = {
            model: modelId,
            messages: [
                { role: 'system', content: systemPrompt },
                { role: 'user', content: userMessageContent }
            ],
            response_format: { type: 'json_object' }
        };
        if (/^gpt-4/i.test(modelId)) openaiBody.temperature = 0.1;

        const response = await fetch('https://api.openai.com/v1/chat/completions', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKeys.openai}` },
            body: JSON.stringify(openaiBody)
        });
        if (!response.ok) {
            const errData = await response.json().catch(() => ({}));
            throw new Error(`OpenAI API: ${errData.error?.message || response.statusText}`);
        }
        const resData = await response.json();
        return resData.choices?.[0]?.message?.content || '';
    }

    if (isGemini(modelId)) {
        if (!apiKeys.gemini) throw new Error(_t('pdfErrMissingGeminiKey', 'Kein Google Gemini API-Key konfiguriert.'));
        const parts = [{ text: systemPrompt + '\n\n' + userContent }];
        if (hasImages) {
            images.forEach((img) => {
                const { mimeType, base64 } = extractBase64Parts(img.dataUrl, img.mimeType || 'image/png');
                parts.push({ inlineData: { mimeType, data: base64 } });
            });
        }

        const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modelId}:generateContent?key=${apiKeys.gemini}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                contents: [{ role: 'user', parts }],
                generationConfig: { responseMimeType: 'application/json' }
            })
        });
        if (!response.ok) {
            const errData = await response.json().catch(() => ({}));
            throw new Error(`Google API: ${errData.error?.message || response.statusText || 'Error'}`);
        }
        const resData = await response.json();
        return resData.candidates?.[0]?.content?.parts?.[0]?.text || '';
    }

    if (isClaude(modelId)) {
        if (!apiKeys.anthropic) throw new Error(_t('pdfErrMissingAnthropicKey', 'Kein Anthropic API-Key konfiguriert.'));
        const userMessageContent = hasImages
            ? [
                ...images.map((img) => {
                    const { mimeType, base64 } = extractBase64Parts(img.dataUrl, img.mimeType || 'image/png');
                    return {
                        type: 'image',
                        source: { type: 'base64', media_type: mimeType, data: base64 }
                    };
                }),
                { type: 'text', text: userContent }
            ]
            : userContent;

        const response = await fetch('https://api.anthropic.com/v1/messages', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'x-api-key': apiKeys.anthropic,
                'anthropic-version': '2023-06-01',
                'anthropic-dangerous-direct-browser-access': 'true'
            },
            body: JSON.stringify({
                model: modelId,
                max_tokens: 4096,
                ...(/claude-3/i.test(modelId) ? { temperature: 0.1 } : {}),
                system: systemPrompt,
                messages: [{ role: 'user', content: userMessageContent }]
            })
        });
        if (!response.ok) {
            const errData = await response.json().catch(() => ({}));
            throw new Error(`Anthropic API: ${errData.error?.message || response.statusText}`);
        }
        const resData = await response.json();
        const textBlocks = Array.isArray(resData.content)
            ? resData.content.filter(b => b && b.type === 'text' && typeof b.text === 'string').map(b => b.text)
            : [];
        return textBlocks.join('\n') || resData.content?.[0]?.text || '';
    }

    // Local Ollama (Text or Vision)
    const imageTokensEstimate = hasImages ? images.length * 1600 : 0;
    const estimatedTokens = Math.ceil((systemPrompt.length + userContent.length) / 3) + 2048 + imageTokensEstimate;
    const optimizedNumCtx = Math.min(32768, Math.max(4096, Math.ceil(estimatedTokens / 512) * 512));

    const userMsg = { role: 'user', content: userContent };
    if (hasImages) {
        userMsg.images = images.map((img) => extractBase64Parts(img.dataUrl, img.mimeType || 'image/png').base64);
    }

    const response = await fetch('http://localhost:11434/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            model: modelId,
            messages: [
                { role: 'system', content: systemPrompt },
                userMsg
            ],
            stream: false,
            options: { temperature: 0.1, num_ctx: optimizedNumCtx }
        })
    });
    if (!response.ok) {
        const errBody = await response.text().catch(() => '');
        const hint = hasImages
            ? ' (Unterstützt dieses Ollama-Modell Vision/Bilder? Sonst Weg A: Lokales Browser-OCR nutzen.)'
            : '';
        throw new Error(`${_t('pdfErrOllama', 'Lokaler Ollama API Fehler (Läuft Ollama auf localhost:11434?)')}${hint}${errBody ? ` — ${errBody.slice(0, 180)}` : ''}`);
    }
    const resData = await response.json();
    return resData.message?.content || '';
};

module.exports = {
    isOllamaLocal,
    isOpenAI,
    isGemini,
    isClaude,
    isCloudModelFn,
    isLikelyVisionModel,
    stripReasoningBlocks,
    parseJsonFromLlm,
    buildPensionSystemPrompt,
    buildStandardSystemPrompt,
    callSelectedModel
};
