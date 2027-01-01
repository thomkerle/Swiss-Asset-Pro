// FinSPA/components/pdf/pdfExtractionUtils.js
// Pure extraction, PDF.js 3-stage reader (Text + AcroForm + Canvas), image ingestion,
// local Tesseract.js OCR, and Multi-Layer Privacy Sanitizer.

const getLocalTodayStr = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const makeUniqueBookingId = (idx = 0) => {
    const rand = Math.random().toString(36).substring(2, 8);
    return `pdf_${Date.now()}_${idx}_${rand}`;
};

const parseSignedAmountSafe = (raw) => {
    if (typeof raw === 'number') return isFinite(raw) ? raw : 0;
    if (raw === null || raw === undefined || raw === '') return 0;
    let str = String(raw).trim();
    const isNegative = /^\s*[-−–]/.test(str) || /\(\s*[\d.,'\s]+\s*\)/.test(str) || /[-−]\s*$/.test(str);
    let s = str
        .replace(/\b[A-Z]{3}\b/gi, '')
        .replace(/[CHF€$£¥\s\u00A0\u0027\u2019\u0060\u00B4_()−–-]/g, '');
    if (s.includes(',') && s.includes('.')) {
        s = s.lastIndexOf(',') > s.lastIndexOf('.') ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
    } else if (s.includes(',')) {
        const parts = s.split(',');
        s = (parts.length === 2 && parts[1].length <= 4) ? `${parts[0]}.${parts[1]}` : s.replace(/,/g, '');
    }
    const n = parseFloat(s);
    if (!isFinite(n)) return 0;
    return isNegative ? -Math.abs(n) : Math.abs(n);
};

const parseAmountSafe = (raw) => Math.abs(parseSignedAmountSafe(raw));

const parseOptionalNumber = (raw) => {
    if (raw === null || raw === undefined || raw === '') return null;
    const n = parseSignedAmountSafe(raw);
    return isFinite(n) ? n : null;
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
const escapeRegex = (str) => String(str || '').replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&');

const KNOWN_CH_PENSION_INSTITUTES = [
    'Swiss Life', 'SwissLife', 'AXA', 'Helvetia', 'Baloise', 'Basler', 'Publica', 'PUBLICA',
    'BVK', 'Vita', 'Profond', 'Swisscanto', 'Tellco', 'Previs', 'Asga', 'ASGA', 'Nest',
    'PensExpert', 'Libera', 'Allianz', 'Zurich', 'Zürich Leben', 'Generali', 'PAX', 'Mobiliar',
    'Vaudoise', 'Comunitas', 'PKE', 'PKB', 'BPK', 'CPV/CAP', 'CPEV', 'CPEG', 'CIEPP',
    'Hotela', 'GastroSocial', 'Medpension', 'Pensionskasse Post', 'Pensionskasse SBB',
    'Pensionskasse Novartis', 'Pensionskasse Roche', 'Pensionskasse UBS', 'VIAC', 'frankly',
    'finpension', 'Descartes', 'Liberty Vorsorge', 'Rendita', 'Spida', 'Aargauische Pensionskasse',
    'Bernische Pensionskasse', 'Luzerner Pensionskasse', 'St. Galler Pensionskasse'
];

const ALL_FINBUNDLE_TYPES = [
    'Einzahlung', 'Auszahlung', 'Kauf', 'Verkauf', 'Dividende',
    'Zinszahlung', 'Wertanpassung', 'Gebühr', 'Abzahlung',
    'Schulderhöhung', 'Umbuchung', 'Split'
];

const EMPTY_PENSION_DATA = {
    asOfDate: getLocalTodayStr(),
    planType: 'obligatory_extra',
    currency: 'CHF',
    totalCapital: 0,
    mandatoryBvgCapital: null,
    extraMandatoryCapital: null,
    additionalAccountsCapital: null,
    maxBuyInPotential: null,
    wefWithdrawalAmount: null,
    projectedCapitalAtRetirement: null,
    projectedAnnualPension: null,
    projectedMonthlyPension: null,
    conversionRatePct: null,
    interestRatePct: null,
    retirementAge: 65,
    annualEmployeeContribution: null,
    annualEmployerContribution: null,
    insuredSalary: null,
    extractionNotes: '',
    warnings: []
};

const detectDocumentProfileLocal = (fullText = '') => {
    const txt = String(fullText || '').toLowerCase();
    const score = { pension_pk: 0, pension_3a: 0, securities: 0, transactions: 0 };

    const addMatches = (profile, patterns, weight = 2) => {
        patterns.forEach((rx) => {
            if (rx.test(txt)) score[profile] += weight;
        });
    };

    addMatches('pension_pk', [
        /\bpensionskasse\b/, /\bvorsorgeausweis\b/, /\bversicherungsausweis\b/,
        /\baltersguthaben\b/, /\bfreizügigkeitsleistung\b/, /\baustrittsleistung\b/,
        /\bumwandlungssatz\b/, /\beinkaufspoten[tz]ial\b/, /\bmaximaler einkauf\b/,
        /\bbvg[\s-]?altersguthaben\b/, /\büberobligatorisch/, /\bobligatorisch/,
        /\bkoordinierter lohn\b/, /\bversicherter lohn\b/, /\bsparguthaben\b/,
        /\bwef[\s-]?vorbezug\b/, /\b1e[\s-]?plan\b/, /\bsammelstiftung\b/,
        /\bavoir de vieillesse\b/, /\bcertificat de prévoyance\b/, /\blpp\b/, /\btaux de conversion\b/,
        /\bavere di vecchiaia\b/, /\bcertificato di previdenza\b/, /\baliquota di conversione\b/,
        /\bvested benefits\b/, /\bpension certificate\b/, /\bconversion rate\b/
    ], 3);

    addMatches('pension_3a', [
        /\bsäule\s*3a\b/, /\bsaeule\s*3a\b/, /\b3a[\s-]?vorsorge/, /\bgebundene vorsorge\b/,
        /\beinzahlungsbescheinigung\b/, /\bsteuerbescheinigung.*3a\b/, /\bpilier\s*3a\b/,
        /\bpilastro\s*3a\b/, /\bpillar\s*3a\b/, /\bviac\b/, /\bfrankly\b/, /\bfinpension\b/,
        /\brückkaufswert\b/, /\bsäule\s*3b\b/, /\blebensversicherung\b/
    ], 3);

    addMatches('securities', [
        /\bisin\b/, /\bvaloren[\s-]?nr/, /\bbörsenabrechnung\b/, /\bwertschriftenabrechnung\b/,
        /\bdividendenabrechnung\b/, /\bcourtage\b/, /\bstempelsteuer\b/, /\bquellensteuer\b/,
        /\bverrechnungssteuer\b/, /\bstückzahl\b/, /\bausführungskurs\b/, /\bex[\s-]?datum\b/,
        /\bcorporate action\b/, /\baktiensplit\b/, /\bdepotauszug\b/
    ], 2);

    addMatches('transactions', [
        /\bkontoauszug\b/, /\bkreditkartenabrechnung\b/, /\bbelastungen\b/, /\bgutschriften\b/,
        /\bvaluta\b/, /\bmonatsrechnung\b/, /\bsaldovortrag\b/, /\banfangssaldo\b/, /\bendsaldo\b/
    ], 2);

    const best = Object.entries(score).sort((a, b) => b[1] - a[1])[0];
    if (!best || best[1] < 3) return 'transactions';
    return best[0];
};

// ============================================================================
// MULTI-LAYER PRIVACY SANITIZER & AUDIT
// ============================================================================

const sanitizePdfText = (rawText, data, safeT) => {
    const _t = safeT || ((_, fb) => fb);
    let safeText = String(rawText || '');
    const dict = {};
    const stats = {
        iban: 0, ahv: 0, email: 0, card: 0, birthDate: 0,
        policyNumbers: 0, personOrEmployer: 0, addressOrPhone: 0, banksAndInstitutes: 0
    };
    let counter = 1;

    const replaceCounted = (regex, replacement, statKey) => {
        safeText = safeText.replace(regex, (...args) => {
            stats[statKey] = (stats[statKey] || 0) + 1;
            return typeof replacement === 'function' ? replacement(...args) : replacement;
        });
    };

    replaceCounted(
        /\b[A-Z]{2}\d{2}(?:\s?[0-9A-Z]{4}){3,5}(?:\s?[0-9A-Z]{1,4})?\b/gi,
        _t('placeholderIban', '[IBAN_ANONYMISIERT]'),
        'iban'
    );

    replaceCounted(
        /\b756[\s.-]?\d{4}[\s.-]?\d{4}[\s.-]?\d{2}\b/g,
        _t('placeholderAhv', '[AHV_ANONYMISIERT]'),
        'ahv'
    );

    // RC10 Multi-Länder PII-Filter (US SSN, UK NINO, IT Codice Fiscale, FR NIR, DE Steuer-ID)
    const idPlaceholder = _t('placeholderTaxIdAnon', '[ID_ANONYMISIERT]');
    // US Social Security Number (XXX-XX-XXXX)
    replaceCounted(/\b\d{3}-\d{2}-\d{4}\b/g, idPlaceholder, 'ahv');
    // UK National Insurance Number (NINO)
    replaceCounted(/\b[A-CEGHJ-PR-TW-Z]{2}\s?\d{2}\s?\d{2}\s?\d{2}\s?[A-D]\b/gi, idPlaceholder, 'ahv');
    // IT Codice Fiscale (16 Zeichen)
    replaceCounted(/\b[A-Z]{6}\d{2}[A-Z]\d{2}[A-Z]\d{3}[A-Z]\b/g, idPlaceholder, 'ahv');
    // FR NIR / Numéro de Sécurité Sociale (15 Ziffern beginnend mit 1 oder 2)
    replaceCounted(/\b[12]\s?\d{2}\s?(?:0[1-9]|1[0-2])\s?\d{2}\s?\d{3}\s?\d{3}\s?\d{2}\b/g, idPlaceholder, 'ahv');
    // ES DNI / NIE (8 Ziffern + Buchstabe oder X/Y/Z + 7 Ziffern + Buchstabe)
    replaceCounted(/\b(?:[XYZ]\d{7}|\d{8})[-\s]?[A-HJ-NP-TV-Z]\b/g, idPlaceholder, 'ahv');
    // AT Sozialversicherungsnummer (SVNR mit Kontext)
    replaceCounted(/((?:SVNR|SV-?Nummer|Sozialversicherungsnummer|Versicherungsnummer)\s*[:.]?\s*)(\d{4}[\s-]?\d{6})/gi, (_, prefix) => `${prefix}${idPlaceholder}`, 'ahv');
    // DE Steuer-ID (11 Ziffern mit Kontext-Label, um Beträge/Depotnummern nicht falsch zu treffen)
    replaceCounted(
        /((?:Steuer-?ID|Steueridentifikationsnummer|IdNr\.?|Identifikationsnummer|TIN|SSN|Tax\s*ID)\s*[:.]?\s*)(\d{2}[\s.-]?\d{3}[\s.-]?\d{3}[\s.-]?\d{3}|\d{3}[\s.-]?\d{2}[\s.-]?\d{4})/gi,
        (_, prefix) => `${prefix}${idPlaceholder}`,
        'ahv'
    );

    replaceCounted(
        /([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/gi,
        _t('placeholderEmail', '[EMAIL_ANONYMISIERT]'),
        'email'
    );

    replaceCounted(
        /((?:Geburtsdatum|Geb\.-?Datum|Geboren(?:\s+am)?|geb\.|Date de naissance|Né(?:e)? le|Data di nascita|Date of birth|DOB)\s*[:.]?\s*)(?:\d{1,2}[./-]\d{1,2}[./-]\d{2,4}|\d{4}-\d{2}-\d{2})/gi,
        (_, prefix) => `${prefix}[GEBURTSDATUM_ANONYMISIERT]`,
        'birthDate'
    );

    replaceCounted(
        /((?:Versicherten-?Nr\.?|Vers\.-?Nr\.?|Versichertennummer|Policen-?Nr\.?|Police-?Nr\.?|Policennummer|Vertrags-?Nr\.?|Anschluss-?Nr\.?|Anschlussvertrag|Kontrakt-?Nr\.?|Personal-?Nr\.?|Pers\.-?Nr\.?|Stamm-?Nr\.?|Kunden-?Nr\.?|Dossier-?Nr\.?|Mitglied-?Nr\.?|ZPV-?Nr\.?|Sozialversicherungs-?Nr\.?|SV-?Nr\.?|N°\s*d['’]assuré|N°\s*de\s*police|N°\s*de\s*contrat|N\.\s*assicurato|N\.\s*polizza|Policy\s*No\.?|Member\s*ID)\s*[:.]?\s*)([A-Z0-9][A-Z0-9./-]{3,28})/gi,
        (_, prefix) => `${prefix}[NUMMER_ANONYMISIERT]`,
        'policyNumbers'
    );

    replaceCounted(
        /((?:Versicherte Person|Versicherter|Versicherte|Name\s*\/?\s*Vorname|Vorname|Nachname|Ehepartner(?:in)?|Partner(?:in)?|Ihr(?:e)? Berater(?:in)?|Sachbearbeiter(?:in)?|Kontaktperson|Assuré(?:e)?|Personne assurée|Assicurato\/a)\s*:\s*)([^\n\r]{2,80})/gi,
        (_, prefix) => `${prefix}[PERSON_ANONYMISIERT]`,
        'personOrEmployer'
    );

    replaceCounted(
        /((?:Arbeitgeber(?:in)?|Firma|Unternehmen|Employeur|Datore di lavoro|Employer)\s*:\s*)([^\n\r]{2,80})/gi,
        (_, prefix) => `${prefix}[ARBEITGEBER_ANONYMISIERT]`,
        'personOrEmployer'
    );

    replaceCounted(
        /((?:Zivilstand|État civil|Stato civile|Marital status|Konfession|Geschlecht|Sexe|Sesso)\s*:\s*)([^\n\r]{2,40})/gi,
        (_, prefix) => `${prefix}[STATUS_ANONYMISIERT]`,
        'personOrEmployer'
    );

    replaceCounted(
        /\b(?:Herrn?|Frau|Monsieur|Madame|Signor(?:a|e)?|Mr\.?|Mrs\.?|Ms\.?)\s+(?:\*\*)?[A-ZÄÖÜ][a-zA-ZäöüÄÖÜéàèêôçß-]+(?:\s+[A-ZÄÖÜ][a-zA-ZäöüÄÖÜéàèêôçß-]+){1,3}(?:\*\*)?/g,
        '[PERSON_ANONYMISIERT]',
        'personOrEmployer'
    );

    replaceCounted(
        /\b(?:\d[ -]*?){13,16}\b/g,
        _t('placeholderCard', '[KARTENNUMMER_ANONYMISIERT]'),
        'card'
    );

    replaceCounted(
        /\b(?:[A-ZÄÖÜ][a-zA-ZäöüÄÖÜéàèß-]+(?:strasse|str\.|weg|gasse|platz|allee|matte|rain|halde|acker|ring)|(?:Rue|Avenue|Av\.|Chemin|Via|Piazza)\s+[A-ZÄÖÜa-zäöüéàè\s-]{2,35})\s+\d+[a-zA-Z]?\b/gi,
        _t('placeholderStreet', '[STRASSE_ANONYMISIERT]'),
        'addressOrPhone'
    );

    replaceCounted(
        /\b(?:CH-)?[1-9]\d{3,4}\s+[A-ZÄÖÜ][a-zA-ZäöüÄÖÜéàèß-]+\b/g,
        _t('placeholderZip', '[PLZ_ORT_ANONYMISIERT]'),
        'addressOrPhone'
    );

    replaceCounted(
        /\b(?:Postfach|Case postale|Casella postale)(?:\s+\d+)?\b/gi,
        _t('placeholderPOBox', '[POSTFACH_ANONYMISIERT]'),
        'addressOrPhone'
    );

    replaceCounted(
        /(?:(?:\+|00)(?:41|49|43)|0\d{1,3})[\s.-]?\d{2,4}[\s.-]?\d{2,4}[\s.-]?\d{2,4}\b/g,
        _t('placeholderPhone', '[TELEFON_ANONYMISIERT]'),
        'addressOrPhone'
    );

    const rawOwner = String(data?.settings?.ownerName || data?.settings?.userName || '').trim();
    const rawAddr = String(data?.settings?.address || '').trim();
    // Strassenstamm ohne Hausnummer extrahieren (z.B. "Bahnhofstrasse 12a" -> "Bahnhofstrasse" & "Bahnhofstr.")
    const streetStem = rawAddr ? rawAddr.replace(/\s+\d+[a-zA-Z]?(?:\s*[-/]\s*\d+[a-zA-Z]?)?\s*$/, '').trim() : '';
    const streetAbbr = (streetStem && /strasse$/i.test(streetStem)) ? streetStem.replace(/strasse$/i, 'str.') : '';

    const userFields = [
        { val: rawOwner, placeholder: _t('placeholderUser', '[BENUTZERNAME]'), key: 'personOrEmployer' },
        { val: data?.settings?.employerName, placeholder: '[ARBEITGEBER_ANONYMISIERT]', key: 'personOrEmployer' },
        { val: rawAddr, placeholder: _t('placeholderStreet', '[STRASSE_ANONYMISIERT]'), key: 'addressOrPhone' },
        { val: streetStem !== rawAddr ? streetStem : '', placeholder: _t('placeholderStreet', '[STRASSE_ANONYMISIERT]'), key: 'addressOrPhone' },
        { val: streetAbbr, placeholder: _t('placeholderStreet', '[STRASSE_ANONYMISIERT]'), key: 'addressOrPhone' },
        { val: data?.settings?.city, placeholder: _t('placeholderCity', '[ORT_ANONYMISIERT]'), key: 'addressOrPhone' },
        { val: data?.settings?.zip, placeholder: _t('placeholderZipOnly', '[PLZ_ANONYMISIERT]'), key: 'addressOrPhone' }
    ];

    // Einzelteile des Namens (Vor-/Nachname >= 4 Zeichen) als Fallback-Maskierung, falls z.B. "Nachname, Vorname" im PDF steht
    if (rawOwner.includes(' ')) {
        rawOwner.split(/[\s,]+/).forEach(part => {
            if (part.trim().length >= 4) {
                userFields.push({ val: part.trim(), placeholder: _t('placeholderUser', '[BENUTZERNAME]'), key: 'personOrEmployer' });
            }
        });
    }

    // Benutzerdefinierte Sperrbegriffe aus Einstellungen -> Benutzer
    const customTermsRaw = String(data?.settings?.customRedactionTerms || '');
    if (customTermsRaw.trim()) {
        customTermsRaw.split(/[,;\n]+/).forEach(term => {
            const cleanTerm = term.trim();
            if (cleanTerm.length >= 3) {
                userFields.push({ val: cleanTerm, placeholder: '[PRIVAT_ANONYMISIERT]', key: 'addressOrPhone' });
            }
        });
    }

    // Längste Begriffe zuerst ersetzen, damit Volladresse vor Teilbegriffen maskiert wird
    userFields
        .filter(f => f.val && typeof f.val === 'string' && f.val.trim().length > 2)
        .sort((a, b) => b.val.trim().length - a.val.trim().length)
        .forEach(field => {
            replaceCounted(new RegExp(escapeRegex(field.val.trim()), 'gi'), field.placeholder, field.key);
        });

    const placeholderBankStr = _t('placeholderBank', '[BANK_');
    const placeholderAccountStr = _t('placeholderAccount', '[KONTO_');

    if (data?.banks) {
        data.banks.forEach(bank => {
            if (bank.name && bank.name.trim().length > 2) {
                const rx = new RegExp(escapeRegex(bank.name.trim()), 'gi');
                if (rx.test(safeText)) {
                    const placeholder = `${placeholderBankStr}${counter++}]`;
                    dict[placeholder] = bank.name;
                    replaceCounted(rx, placeholder, 'banksAndInstitutes');
                }
            }
            const anonymizeNodes = (nodes) => {
                (nodes || []).forEach(node => {
                    if (node.name && node.name.trim().length > 2) {
                        const rx = new RegExp(escapeRegex(node.name.trim()), 'gi');
                        if (rx.test(safeText)) {
                            const placeholder = `${placeholderAccountStr}${counter++}]`;
                            dict[placeholder] = node.name;
                            replaceCounted(rx, placeholder, 'banksAndInstitutes');
                        }
                    }
                    if (node.children) anonymizeNodes(node.children);
                });
            };
            if (bank.children) anonymizeNodes(bank.children);
        });
    }

    KNOWN_CH_PENSION_INSTITUTES.forEach(inst => {
        const rx = new RegExp(`\\b${escapeRegex(inst)}\\b`, 'gi');
        if (rx.test(safeText)) {
            const placeholder = `[INSTITUT_${counter++}]`;
            dict[placeholder] = inst;
            replaceCounted(rx, placeholder, 'banksAndInstitutes');
        }
    });

    return { safeText, dict, stats };
};

const desanitizeText = (llmJsonString, dict) => {
    let restoredString = String(llmJsonString || '');
    Object.entries(dict || {}).forEach(([placeholder, realName]) => {
        restoredString = restoredString.replace(new RegExp(escapeRegex(placeholder), 'gi'), realName);
    });
    return restoredString;
};

const auditPiiText = (pagesArray, data, safeT) => {
    const _t = safeT || ((_, fb) => fb);
    const combined = (pagesArray || []).join('\n');
    const warnings = [];
    if (/\b756[\s.-]?\d{4}[\s.-]?\d{4}[\s.-]?\d{2}\b/.test(combined)) {
        warnings.push(_t('pdfAuditAhv', 'Mögliche ungeschwärzte AHV-Nummer erkannt.'));
    }
    if (
        /\b\d{3}-\d{2}-\d{4}\b/.test(combined) ||
        /\b[A-CEGHJ-PR-TW-Z]{2}\s?\d{2}\s?\d{2}\s?\d{2}\s?[A-D]\b/i.test(combined) ||
        /\b[A-Z]{6}\d{2}[A-Z]\d{2}[A-Z]\d{3}[A-Z]\b/.test(combined) ||
        /\b[12]\s?\d{2}\s?(?:0[1-9]|1[0-2])\s?\d{2}\s?\d{3}\s?\d{3}\s?\d{2}\b/.test(combined) ||
        /\b(?:[XYZ]\d{7}|\d{8})[-\s]?[A-HJ-NP-TV-Z]\b/.test(combined)
    ) {
        warnings.push(_t('pdfAuditNationalId', 'Mögliche ungeschwärzte Steuer- oder Sozialversicherungs-ID (SSN/NINO/CF/NIR) erkannt.'));
    }
    if (/\b[A-Z]{2}\d{2}(?:\s?[0-9A-Z]{4}){3,5}\b/i.test(combined)) {
        warnings.push(_t('pdfAuditIban', 'Mögliche ungeschwärzte IBAN erkannt.'));
    }
    if (/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/.test(combined)) {
        warnings.push(_t('pdfAuditEmail', 'Mögliche ungeschwärzte E-Mail-Adresse erkannt.'));
    }
    if (/\b(?:Herrn?|Frau|Monsieur|Madame|Signor(?:a|e)?)\s+[A-ZÄÖÜ]/i.test(combined)) {
        warnings.push(_t('pdfAuditSalutation', 'Mögliche Anrede mit Personennamen noch sichtbar.'));
    }
    const owner = data?.settings?.ownerName || data?.settings?.userName;
    if (owner && owner.trim().length > 2 && combined.toLowerCase().includes(owner.trim().toLowerCase())) {
        warnings.push(_t('pdfAuditOwner', 'Dein hinterlegter Benutzername kommt noch im Text vor.'));
    }
    const addr = String(data?.settings?.address || '').trim();
    const addrStem = addr ? addr.replace(/\s+\d+[a-zA-Z]?(?:\s*[-/]\s*\d+[a-zA-Z]?)?\s*$/, '').trim() : '';
    if (addrStem && addrStem.length > 3 && combined.toLowerCase().includes(addrStem.toLowerCase())) {
        warnings.push(_t('pdfAuditAddress', 'Deine hinterlegte Strasse / Adresse kommt noch im Text vor.'));
    }
    return warnings;
};

// ============================================================================
// COORDINATE TRANSFORM & CMAP QUALITY DIAGNOSTICS
// ============================================================================

const applyViewportTransform = (viewportTransform, x, y) => {
    const vt = Array.isArray(viewportTransform) && viewportTransform.length >= 6
        ? viewportTransform
        : [1, 0, 0, -1, 0, 0];
    return {
        x: vt[0] * x + vt[2] * y + vt[4],
        y: vt[1] * x + vt[3] * y + vt[5]
    };
};

const evaluateTextQuality = (fullText, numPages = 1) => {
    const stripped = String(fullText || '')
        .replace(/===\s*SEITE\s+\d+\s*===/gi, '')
        .replace(/-{20,}/g, '')
        .replace(/\s+/g, '');

    const totalChars = stripped.length;
    if (totalChars === 0) {
        return {
            charCount: 0,
            corruptedCount: 0,
            corruptedRatio: 0,
            isTooShort: true,
            isCmapCorrupted: false,
            qualityLabel: 'empty'
        };
    }

    // Detect replacement char (\uFFFD), Private Use Area (\uE000-\uF8FF), and non-printable control chars
    let corruptedCount = 0;
    let alnumCount = 0;
    for (let i = 0; i < stripped.length; i++) {
        const code = stripped.charCodeAt(i);
        if (
            code === 0xFFFD ||
            (code >= 0xE000 && code <= 0xF8FF) ||
            (code < 0x20 && code !== 0x09 && code !== 0x0A && code !== 0x0D) ||
            (code >= 0x7F && code <= 0x9F)
        ) {
            corruptedCount++;
        } else if (/[0-9A-Za-zÄÖÜäöüßéàèêîôûçÉÀÈÊÎÔÛÇ]/.test(stripped[i])) {
            alnumCount++;
        }
    }

    const corruptedRatio = totalChars > 0 ? corruptedCount / totalChars : 0;
    const alnumRatio = totalChars > 0 ? alnumCount / totalChars : 0;
    const isTooShort = totalChars < Math.max(30, Math.min(numPages, 3) * 15);
    const isCmapCorrupted = corruptedCount >= 5 || corruptedRatio > 0.03 || (totalChars >= 40 && alnumRatio < 0.35);

    let qualityLabel = 'good';
    if (isCmapCorrupted) qualityLabel = 'cmap_corrupted';
    else if (isTooShort) qualityLabel = 'too_short';

    return {
        charCount: totalChars,
        corruptedCount,
        corruptedRatio,
        alnumRatio,
        isTooShort,
        isCmapCorrupted,
        qualityLabel
    };
};


// ============================================================================
// SMART AUTO-BLACKOUT (RC15 Welle 2): PDF-TEXTKOORDINATEN FÜR VISUELLE SCHWÄRZUNG
// ============================================================================
const computeSuggestedBlackoutRects = (pageItems, pageWidth, pageHeight, data = null) => {
    if (!Array.isArray(pageItems) || pageItems.length === 0 || !(pageWidth > 0) || !(pageHeight > 0)) return [];

    const settings = data?.settings || {};
    const sensitiveTerms = [];
    const addTerm = (val, tag, minLen = 3) => {
        const s = String(val || '').trim();
        if (s.length >= minLen) sensitiveTerms.push({ term: s.toLowerCase(), tag });
    };

    const rawOwner = String(settings.ownerName || settings.userName || '').trim();
    if (rawOwner) {
        addTerm(rawOwner, 'Name', 3);
        if (rawOwner.includes(' ')) {
            rawOwner.split(/[\s,]+/).forEach(p => addTerm(p, 'Name', 4));
        }
    }
    const rawAddr = String(settings.address || '').trim();
    if (rawAddr) {
        addTerm(rawAddr, 'Adresse', 3);
        const stem = rawAddr.replace(/\s+\d+[a-zA-Z]?(?:\s*[-/]\s*\d+[a-zA-Z]?)?\s*$/, '').trim();
        if (stem && stem !== rawAddr) addTerm(stem, 'Adresse', 4);
        if (stem && /strasse$/i.test(stem)) addTerm(stem.replace(/strasse$/i, 'str.'), 'Adresse', 4);
    }
    addTerm(settings.zip, 'PLZ', 4);
    addTerm(settings.city, 'Ort', 3);
    addTerm(settings.employerName, 'Arbeitgeber', 3);
    if (settings.customRedactionTerms) {
        String(settings.customRedactionTerms).split(/[,;\n]+/).forEach(t => addTerm(t, 'Privat', 3));
    }

    const piiRegexes = [
        { rx: /\b756[\s.-]?\d{4}[\s.-]?\d{4}[\s.-]?\d{2}\b/, tag: 'AHV' },
        { rx: /\b[A-Z]{2}\d{2}(?:\s?[0-9A-Z]{4}){3,5}\b/i, tag: 'IBAN' },
        { rx: /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/, tag: 'E-Mail' },
        { rx: /\b\d{3}-\d{2}-\d{4}\b/, tag: 'ID' },
        { rx: /(?:(?:\+|00)(?:41|49|43)|0\d{1,3})[\s.-]?\d{2,4}[\s.-]?\d{2,4}[\s.-]?\d{2,4}\b/, tag: 'Telefon' },
        { rx: /^\s*(?:Herrn?|Frau|Monsieur|Madame|Signor(?:a|e)?)\s+[A-ZÄÖÜ]/i, tag: 'Anrede' }
    ];

    // Text-Items zu visuellen Zeilen gruppieren (Toleranz 5pt vertikal)
    const lines = [];
    pageItems.forEach(it => {
        if (!it || !it.str || !isFinite(it.vx) || !isFinite(it.vy)) return;
        let line = lines.find(l => Math.abs(l.vy - it.vy) <= 5.5);
        if (!line) {
            line = { vy: it.vy, items: [] };
            lines.push(line);
        }
        line.items.push(it);
    });

    const rawRects = [];
    const padX = 4;
    const padY = 3;

    const pushBoxForItems = (itemsSubset, tag) => {
        if (!itemsSubset || itemsSubset.length === 0) return;
        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
        itemsSubset.forEach(it => {
            const h = Math.max(8, Math.min(34, Number(it.vh) || 12));
            const estW = Number(it.vw) > 0 ? Number(it.vw) : Math.max(12, String(it.str || '').length * h * 0.56);
            const x1 = it.vx - padX;
            const x2 = it.vx + estW + padX;
            const y1 = it.vy - h * 0.88 - padY;
            const y2 = it.vy + h * 0.28 + padY;
            if (x1 < minX) minX = x1;
            if (x2 > maxX) maxX = x2;
            if (y1 < minY) minY = y1;
            if (y2 > maxY) maxY = y2;
        });
        if (!isFinite(minX) || !isFinite(maxX) || maxX <= minX || maxY <= minY) return;
        const nx = Math.max(0, Math.min(0.99, minX / pageWidth));
        const ny = Math.max(0, Math.min(0.99, minY / pageHeight));
        const nw = Math.max(0.015, Math.min(1 - nx, (maxX - minX) / pageWidth));
        const nh = Math.max(0.01, Math.min(1 - ny, (maxY - minY) / pageHeight));
        rawRects.push({ x: nx, y: ny, w: nw, h: nh, tag, auto: true });
    };

    lines.forEach(line => {
        line.items.sort((a, b) => a.vx - b.vx);
        const lineText = line.items.map(it => it.str).join(' ');
        const lineLower = lineText.toLowerCase();

        // 1. Prüfen ob ganze Zeile (z.B. mehrteilige IBAN, Adresse oder Anrede) matcht
        let matchedLineTag = null;
        for (let r = 0; r < piiRegexes.length; r++) {
            if (piiRegexes[r].rx.test(lineText)) {
                matchedLineTag = piiRegexes[r].tag;
                break;
            }
        }
        if (!matchedLineTag) {
            for (let tIdx = 0; tIdx < sensitiveTerms.length; tIdx++) {
                if (lineLower.includes(sensitiveTerms[tIdx].term)) {
                    matchedLineTag = sensitiveTerms[tIdx].tag;
                    break;
                }
            }
        }
        if (!matchedLineTag) return;

        // 2. Versuchen, gezielt die betroffenen Items in der Zeile einzugrenzen (falls Zeile lang & breit ist)
        const matchedItems = line.items.filter(it => {
            const s = String(it.str || '');
            const sl = s.toLowerCase();
            if (piiRegexes.some(p => p.rx.test(s))) return true;
            if (sensitiveTerms.some(st => sl.includes(st.term) || (sl.length >= 4 && st.term.includes(sl)))) return true;
            return false;
        });

        // Bei mehrteiligen Treffern (z.B. IBAN mit Leerzeichen oder "Anrede Vorname Nachname") lieber die komplette kompakte Gruppe schwärzen
        if (matchedItems.length > 0 && matchedLineTag !== 'IBAN' && matchedLineTag !== 'AHV' && matchedLineTag !== 'Anrede') {
            pushBoxForItems(matchedItems, matchedLineTag);
        } else {
            pushBoxForItems(line.items, matchedLineTag);
        }
    });

    // Nahezu identische / stark überlappende Boxen deduplizieren
    const merged = [];
    rawRects.forEach(r => {
        const dup = merged.some(m =>
            Math.abs(m.y - r.y) < 0.012 &&
            Math.abs(m.x - r.x) < 0.03 &&
            Math.abs(m.w - r.w) < 0.04
        );
        if (!dup) merged.push(r);
    });
    return merged;
};

// ============================================================================
// 3-STAGE ROBUST PDF EXTRACTION (TEXT + ACROFORM + HIGH-RES CANVAS RENDERING)
// ============================================================================

const renderPdfPagesToImages = async (pdf, options = {}) => {
    const scaleTarget = options.scale || 2.0;
    const maxPages = options.maxPages || 15;
    const maxDimension = options.maxDimension || 2400;
    const onProgress = options.onProgress || (() => {});
    const pageCount = Math.min(pdf.numPages, maxPages);
    const images = [];

    for (let i = 1; i <= pageCount; i++) {
        onProgress(`Rendere PDF-Seite ${i} von ${pageCount} (2.0× Auflösung)...`);
        const page = await pdf.getPage(i);
        const baseViewport = page.getViewport({ scale: 1.0 });
        const maxSide = Math.max(baseViewport.width, baseViewport.height, 1);
        const safeScale = Math.min(scaleTarget, maxDimension / maxSide);
        const viewport = page.getViewport({ scale: Math.max(1.0, safeScale) });

        const canvas = document.createElement('canvas');
        canvas.width = Math.round(viewport.width);
        canvas.height = Math.round(viewport.height);
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        await page.render({ canvasContext: ctx, viewport }).promise;
        const dataUrl = canvas.toDataURL('image/png');
        images.push({
            pageNum: i,
            dataUrl,
            mimeType: 'image/png',
            width: canvas.width,
            height: canvas.height,
            sourceName: `PDF Seite ${i}`
        });

        // Release canvas memory promptly
        canvas.width = 0;
        canvas.height = 0;
    }

    return images;
};

const extractAcroFormAnnotations = async (page, viewport) => {
    const extracted = [];
    try {
        const annotations = await page.getAnnotations();
        if (!Array.isArray(annotations)) return extracted;

        annotations.forEach((ann) => {
            if (!ann || typeof ann !== 'object') return;
            // Skip pure navigation links without visible content
            if (ann.subtype === 'Link') return;

            let rawVal = '';
            if (ann.fieldValue !== undefined && ann.fieldValue !== null && ann.fieldValue !== '' && ann.fieldValue !== 'Off') {
                rawVal = Array.isArray(ann.fieldValue) ? ann.fieldValue.join(', ') : String(ann.fieldValue);
            } else if (ann.contentsObj && typeof ann.contentsObj.str === 'string' && ann.contentsObj.str.trim()) {
                rawVal = ann.contentsObj.str;
            } else if (typeof ann.contents === 'string' && ann.contents.trim()) {
                rawVal = ann.contents;
            } else if (typeof ann.buttonValue === 'string' && ann.checkBox && ann.fieldValue && ann.fieldValue !== 'Off') {
                rawVal = ann.buttonValue;
            }

            const cleaned = String(rawVal || '').replace(/\r\n/g, ' ').replace(/\s+/g, ' ').trim();
            if (!cleaned) return;

            let vx = 0;
            let vy = 0;
            if (Array.isArray(ann.rect) && ann.rect.length >= 4) {
                const p1 = applyViewportTransform(viewport.transform, ann.rect[0], ann.rect[1]);
                const p2 = applyViewportTransform(viewport.transform, ann.rect[2], ann.rect[3]);
                vx = Math.min(p1.x, p2.x);
                vy = (p1.y + p2.y) / 2;
            }

            extracted.push({
                str: cleaned,
                vx,
                vy,
                isBold: false,
                isFormField: true
            });
        });
    } catch (err) {
        console.warn('AcroForm Annotation extraction skipped on page:', err);
    }
    return extracted;
};

const extractPdfDocument = async (uint8Bytes, options = {}) => {
    if (typeof window === 'undefined' || !window.pdfjsLib) {
        const err = new Error('PDF.js Bibliothek ist nicht geladen. Bitte App neu laden.');
        err.code = 'PDFJS_MISSING';
        throw err;
    }

    const password = options.password || undefined;
    const forceRenderImages = Boolean(options.forceRenderImages);
    const data = options.data || null;
    const onProgress = options.onProgress || (() => {});

    // Always pass a fresh Uint8Array copy so Worker transfer cannot detach caller's buffer
    const dataCopy = new Uint8Array(uint8Bytes);
    const loadingTask = window.pdfjsLib.getDocument({
        data: dataCopy,
        ...(password ? { password } : {})
    });

    const pdf = await loadingTask.promise;
    const allPagesData = [];
    let totalFormFields = 0;

    for (let i = 1; i <= pdf.numPages; i++) {
        onProgress(`Lese PDF-Seite ${i} von ${pdf.numPages} (Text & Formularfelder)...`);
        const page = await pdf.getPage(i);
        const viewport = page.getViewport({ scale: 1.0 });
        const textContent = await page.getTextContent();
        const styles = textContent?.styles || {};

        // Stage 1: Guard against TextMarkedContent items without .str
        const normalizedTextItems = [];
        const rawItems = Array.isArray(textContent?.items) ? textContent.items : [];

        rawItems.forEach((item) => {
            if (!item || typeof item.str !== 'string') return;
            const trimmed = item.str.trim();
            if (trimmed.length === 0) return;

            let vx = 0;
            let vy = 0;
            let vh = Math.abs(Number(item.height) || 12);
            let vw = Math.abs(Number(item.width) || 0);
            if (Array.isArray(item.transform) && item.transform.length >= 6) {
                if (window.pdfjsLib?.Util?.transform) {
                    const tx = window.pdfjsLib.Util.transform(viewport.transform, item.transform);
                    vx = tx[4];
                    vy = tx[5];
                    const hCalc = Math.hypot(tx[2] || 0, tx[3] || 0);
                    if (hCalc > 4) vh = hCalc;
                } else {
                    const pt = applyViewportTransform(viewport.transform, item.transform[4], item.transform[5]);
                    vx = pt.x;
                    vy = pt.y;
                }
            }

            const fontInfo = styles[item.fontName];
            const isBold = Boolean(
                fontInfo && (
                    (fontInfo.fontFamily && String(fontInfo.fontFamily).toLowerCase().includes('bold')) ||
                    (fontInfo.name && String(fontInfo.name).toLowerCase().includes('bold'))
                )
            );

            normalizedTextItems.push({
                str: trimmed,
                vx,
                vy,
                vw,
                vh,
                isBold,
                isFormField: false
            });
        });

        // Stage 2: Extract AcroForm fields / annotations
        const formItems = await extractAcroFormAnnotations(page, viewport);
        totalFormFields += formItems.length;

        // Avoid exact duplicate overlay if PDF already rendered the field text in textContent at same spot
        const mergedItems = [...normalizedTextItems];
        formItems.forEach((fi) => {
            const duplicateNearby = normalizedTextItems.some(
                (ti) => ti.str === fi.str && Math.abs(ti.vx - fi.vx) < 12 && Math.abs(ti.vy - fi.vy) < 12
            );
            if (!duplicateNearby) mergedItems.push(fi);
        });

        allPagesData.push({
            items: mergedItems,
            pageHeight: viewport.height,
            pageWidth: viewport.width
        });
    }

    // Header/Footer recurrence detection across multi-page PDFs
    const stringFrequency = {};
    if (pdf.numPages > 1) {
        allPagesData.forEach((pageData) => {
            const uniqueStrings = new Set(pageData.items.map((it) => it.str));
            uniqueStrings.forEach((s) => {
                stringFrequency[s] = (stringFrequency[s] || 0) + 1;
            });
        });
    }

    const recurrenceThreshold = Math.ceil(pdf.numPages * 0.6);
    const recurringStrings = new Set(
        Object.entries(stringFrequency)
            .filter(([str, count]) => count >= recurrenceThreshold && str.length > 3)
            .map(([str]) => str)
    );

    let fullText = '';
    const pagesArray = [];
    const lineTolerance = 4.5;

    allPagesData.forEach((pageData, index) => {
        const lines = [];
        const pageHeight = pageData.pageHeight || 842;

        pageData.items.forEach((item) => {
            const { str, vx, vy, isBold } = item;
            // In viewport coordinates, Y=0 is TOP and Y=pageHeight is BOTTOM
            const isHeaderOrFooter = (vy < pageHeight * 0.05) || (vy > pageHeight * 0.95);
            if (recurringStrings.has(str) && isHeaderOrFooter && !item.isFormField) return;

            const formattedText = isBold ? `**${str}**` : str;
            const foundLine = lines.find((line) => Math.abs(line.y - vy) <= lineTolerance);
            if (foundLine) foundLine.items.push({ x: vx, text: formattedText });
            else lines.push({ y: vy, items: [{ x: vx, text: formattedText }] });
        });

        // Sort top-to-bottom in viewport space (ascending Y)
        lines.sort((a, b) => a.y - b.y);

        const textLines = [];
        for (let i = 0; i < lines.length; i++) {
            lines[i].items.sort((a, b) => a.x - b.x);
            let lineText = '';
            lines[i].items.forEach((it) => {
                const targetPos = Math.max(0, Math.floor(it.x / 4.5));
                if (targetPos > lineText.length) lineText += ' '.repeat(targetPos - lineText.length);
                else if (lineText.length > 0) lineText += ' ';
                lineText += it.text;
            });

            if (i > 0 && (lines[i].y - lines[i - 1].y) > 12) {
                textLines.push('\n' + '-'.repeat(100) + '\n');
            }
            textLines.push(lineText);
        }

        const pageText = textLines.join('\n');
        pagesArray.push(pageText);
        fullText += `\n\n=== SEITE ${index + 1} ===\n\n` + pageText;
    });

    const trimmedFullText = fullText.trim();
    const quality = evaluateTextQuality(trimmedFullText, pdf.numPages);
    const needsVisualFallback = forceRenderImages || quality.isTooShort || quality.isCmapCorrupted;

    // Stage 3: Seamless high-res Canvas rendering if text layer is empty/corrupted or requested
    let pageImages = [];
    if (needsVisualFallback) {
        pageImages = await renderPdfPagesToImages(pdf, {
            scale: 2.0,
            maxPages: 15,
            onProgress
        });
        // RC15 Welle 2: Smart Auto-Blackout Koordinaten aus PDF-Textlayer an jede gerenderte Seite hängen
        pageImages = pageImages.map((img, idx) => {
            const pData = allPagesData[idx];
            const suggestedRedactions = pData
                ? computeSuggestedBlackoutRects(pData.items, pData.pageWidth, pData.pageHeight, data)
                : [];
            return { ...img, suggestedRedactions };
        });
    }

    const diagnostics = {
        sourceType: 'pdf',
        numPages: pdf.numPages,
        charCount: quality.charCount,
        formFieldCount: totalFormFields,
        corruptedCount: quality.corruptedCount,
        corruptedRatio: quality.corruptedRatio,
        qualityLabel: quality.qualityLabel,
        isTooShort: quality.isTooShort,
        isCmapCorrupted: quality.isCmapCorrupted,
        renderedImageCount: pageImages.length,
        hasUsableText: !quality.isTooShort && !quality.isCmapCorrupted
    };

    return {
        fullText: trimmedFullText,
        pagesArray,
        pageImages,
        diagnostics
    };
};

// ============================================================================
// IMAGE / SCREENSHOT INGESTION (PNG, JPG, WebP, BMP, Clipboard)
// ============================================================================

const ACCEPTED_IMAGE_MIME = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/bmp', 'image/heic', 'image/heif'];
const ACCEPTED_IMAGE_EXT = ['.png', '.jpg', '.jpeg', '.webp', '.bmp', '.heic', '.heif'];

const isSupportedImageFile = (file) => {
    if (!file) return false;
    const type = String(file.type || '').toLowerCase();
    const name = String(file.name || '').toLowerCase();
    return type.startsWith('image/') || ACCEPTED_IMAGE_MIME.includes(type) || ACCEPTED_IMAGE_EXT.some((ext) => name.endsWith(ext));
};

const isSupportedPdfFile = (file) => {
    if (!file) return false;
    const type = String(file.type || '').toLowerCase();
    const name = String(file.name || '').toLowerCase();
    return type === 'application/pdf' || name.endsWith('.pdf');
};

const readFileAsDataUrl = (file) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error(`Konnte Datei "${file.name || 'Bild'}" nicht lesen.`));
    reader.readAsDataURL(file);
});

const getImageDimensions = (dataUrl) => new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth || img.width, height: img.naturalHeight || img.height });
    img.onerror = () => resolve({ width: 0, height: 0 });
    img.src = dataUrl;
});

const normalizeImageToPngIfNeeded = async (dataUrl, mimeType) => {
    // BMP is poorly supported by Cloud Vision APIs; normalize BMP (or huge images > 2400px) to PNG
    const dims = await getImageDimensions(dataUrl);
    const maxDim = 2400;
    const needsResize = dims.width > maxDim || dims.height > maxDim;
    const isBmp = String(mimeType || '').toLowerCase().includes('bmp') || String(dataUrl).startsWith('data:image/bmp');

    if (!isBmp && !needsResize) {
        return { dataUrl, mimeType: mimeType || 'image/png', width: dims.width, height: dims.height };
    }

    return new Promise((resolve) => {
        const img = new Image();
        img.onload = () => {
            let w = img.naturalWidth || img.width;
            let h = img.naturalHeight || img.height;
            if (w > maxDim || h > maxDim) {
                const ratio = Math.min(maxDim / w, maxDim / h);
                w = Math.round(w * ratio);
                h = Math.round(h * ratio);
            }
            const canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(0, 0, w, h);
            ctx.drawImage(img, 0, 0, w, h);
            const pngUrl = canvas.toDataURL('image/png');
            canvas.width = 0;
            canvas.height = 0;
            resolve({ dataUrl: pngUrl, mimeType: 'image/png', width: w, height: h });
        };
        img.onerror = () => resolve({ dataUrl, mimeType: 'image/png', width: dims.width, height: dims.height });
        img.src = dataUrl;
    });
};

const readImageFilesAsPages = async (files, startPageNum = 1) => {
    const list = Array.from(files || []).filter(isSupportedImageFile);
    const pages = [];
    for (let i = 0; i < list.length; i++) {
        const f = list[i];
        const rawUrl = await readFileAsDataUrl(f);
        const norm = await normalizeImageToPngIfNeeded(rawUrl, f.type);
        pages.push({
            pageNum: startPageNum + i,
            dataUrl: norm.dataUrl,
            mimeType: norm.mimeType,
            width: norm.width,
            height: norm.height,
            sourceName: f.name || `Screenshot ${startPageNum + i}`
        });
    }
    return pages;
};

// 90°-Drehung im Uhrzeigersinn (100% lokal via Offscreen-Canvas für gedrehte Handyfotos)
const rotateImageDataUrl90 = (dataUrl) => new Promise((resolve) => {
    if (!dataUrl) { resolve({ dataUrl, mimeType: 'image/png', width: 0, height: 0 }); return; }
    const img = new Image();
    img.onload = () => {
        const srcW = img.naturalWidth || img.width || 1;
        const srcH = img.naturalHeight || img.height || 1;
        const canvas = document.createElement('canvas');
        canvas.width = srcH;
        canvas.height = srcW;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.translate(canvas.width / 2, canvas.height / 2);
        ctx.rotate(Math.PI / 2);
        ctx.drawImage(img, -srcW / 2, -srcH / 2);
        const outUrl = canvas.toDataURL('image/png');
        const outW = canvas.width;
        const outH = canvas.height;
        canvas.width = 0;
        canvas.height = 0;
        resolve({ dataUrl: outUrl, mimeType: 'image/png', width: outW, height: outH });
    };
    img.onerror = () => resolve({ dataUrl, mimeType: 'image/png', width: 0, height: 0 });
    img.src = dataUrl;
});

// Lokale Dokument-Kontrast-Optimierung für Smartphone-Kamerafotos (Kassenzettel, Rechnungen, PK-Ausweise)
const enhanceDocumentImageDataUrl = (dataUrl) => new Promise((resolve) => {
    if (!dataUrl) { resolve(dataUrl); return; }
    const img = new Image();
    img.onload = () => {
        try {
            const maxDim = 2200;
            let w = img.naturalWidth || img.width || 1;
            let h = img.naturalHeight || img.height || 1;
            if (w > maxDim || h > maxDim) {
                const ratio = Math.min(maxDim / w, maxDim / h);
                w = Math.round(w * ratio);
                h = Math.round(h * ratio);
            }
            const canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(0, 0, w, h);
            ctx.drawImage(img, 0, 0, w, h);

            const imageData = ctx.getImageData(0, 0, w, h);
            const d = imageData.data;
            // Moderater Dokument-Kontrast-Boost + helles Papier leicht aufhellen (schont dunkle Schrift & Zahlen)
            const contrast = 1.24;
            const brightness = 10;
            for (let i = 0; i < d.length; i += 4) {
                let r = (d[i] - 128) * contrast + 128 + brightness;
                let g = (d[i + 1] - 128) * contrast + 128 + brightness;
                let b = (d[i + 2] - 128) * contrast + 128 + brightness;
                // Sehr helle Grautöne (Papierhintergrund) sauber Richtung Weiss ziehen
                if (r > 218 && g > 218 && b > 218) {
                    r = Math.min(255, r + 18);
                    g = Math.min(255, g + 18);
                    b = Math.min(255, b + 18);
                }
                d[i] = r < 0 ? 0 : (r > 255 ? 255 : r);
                d[i + 1] = g < 0 ? 0 : (g > 255 ? 255 : g);
                d[i + 2] = b < 0 ? 0 : (b > 255 ? 255 : b);
            }
            ctx.putImageData(imageData, 0, 0);
            const outUrl = canvas.toDataURL('image/jpeg', 0.92);
            canvas.width = 0;
            canvas.height = 0;
            resolve(outUrl);
        } catch (err) {
            resolve(dataUrl);
        }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
});

const convertDataUrlsToPages = async (items, startPageNum = 1) => {
    const pages = [];
    const list = Array.isArray(items) ? items.filter(Boolean) : [];
    for (let i = 0; i < list.length; i++) {
        const item = typeof list[i] === 'string' ? { dataUrl: list[i] } : list[i];
        if (!item?.dataUrl) continue;
        const mime = item.mimeType || (String(item.dataUrl).startsWith('data:image/jpeg') ? 'image/jpeg' : 'image/png');
        const norm = await normalizeImageToPngIfNeeded(item.dataUrl, mime);
        pages.push({
            pageNum: startPageNum + pages.length,
            dataUrl: norm.dataUrl,
            mimeType: norm.mimeType,
            width: norm.width,
            height: norm.height,
            sourceName: item.sourceName || `Kamera-Scan ${startPageNum + pages.length}`
        });
    }
    return pages;
};

// ============================================================================
// WEG A: 100% LOKALES BROWSER-OCR (Tesseract.js, deu+fra+ita+eng)
// ============================================================================

let tesseractLoadPromise = null;

const loadScriptTag = (url) => new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = url;
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.setAttribute('data-finbundle-tesseract', '1');
    script.onload = () => {
        if (window.Tesseract) resolve(window.Tesseract);
        else reject(new Error('Tesseract.js wurde geladen, aber window.Tesseract fehlt.'));
    };
    script.onerror = () => {
        script.remove();
        reject(new Error(`Script konnte nicht geladen werden: ${url}`));
    };
    document.head.appendChild(script);
});

const ensureTesseractLoaded = async () => {
    if (typeof window !== 'undefined' && window.Tesseract) return window.Tesseract;

    if (typeof document === 'undefined') {
        throw new Error('Tesseract.js benötigt eine Browser-Umgebung.');
    }

    if (!tesseractLoadPromise) {
        const cdnUrls = [
            'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js',
            'https://unpkg.com/tesseract.js@5/dist/tesseract.min.js'
        ];
        tesseractLoadPromise = (async () => {
            let lastErr = null;
            for (let i = 0; i < cdnUrls.length; i++) {
                try {
                    return await loadScriptTag(cdnUrls[i]);
                } catch (err) {
                    lastErr = err;
                }
            }
            tesseractLoadPromise = null;
            throw new Error(
                'Tesseract.js konnte nicht im Browser geladen werden (Offline oder blockiertes CDN?). ' +
                'Nutze alternativ Weg B (Direkte Vision-KI) oder binde tesseract.min.js lokal über window.Tesseract ein.' +
                (lastErr ? ` (${lastErr.message})` : '')
            );
        })();
    }
    return tesseractLoadPromise;
};

const runLocalTesseractOcr = async (pageImages, onProgress = () => {}) => {
    if (!Array.isArray(pageImages) || pageImages.length === 0) {
        throw new Error('Keine Seitenbilder für OCR vorhanden.');
    }

    onProgress('Initialisiere lokales Browser-OCR (Tesseract.js: deu+fra+ita+eng)...');
    const Tesseract = await ensureTesseractLoaded();
    const pagesArray = [];
    let fullText = '';

    let worker = null;
    try {
        if (typeof Tesseract.createWorker === 'function') {
            try {
                worker = await Tesseract.createWorker('deu+fra+ita+eng', 1, {
                    logger: (m) => {
                        if (m && m.status) {
                            const pct = typeof m.progress === 'number' ? ` (${Math.round(m.progress * 100)}%)` : '';
                            onProgress(`Lokales OCR: ${m.status}${pct}`);
                        }
                    }
                });
            } catch (langErr) {
                console.warn('Fallback auf deu+eng OCR Sprachpaket:', langErr);
                worker = await Tesseract.createWorker('deu+eng', 1, {
                    logger: (m) => {
                        if (m && m.status) {
                            const pct = typeof m.progress === 'number' ? ` (${Math.round(m.progress * 100)}%)` : '';
                            onProgress(`Lokales OCR (deu+eng): ${m.status}${pct}`);
                        }
                    }
                });
            }

            for (let i = 0; i < pageImages.length; i++) {
                onProgress(`Lokales OCR: Erkenne Text auf Seite ${i + 1} von ${pageImages.length}...`);
                const res = await worker.recognize(pageImages[i].dataUrl);
                const pageText = String(res?.data?.text || '').trim();
                pagesArray.push(pageText);
                fullText += `\n\n=== SEITE ${i + 1} (OCR) ===\n\n` + pageText;
            }
        } else {
            for (let i = 0; i < pageImages.length; i++) {
                onProgress(`Lokales OCR: Erkenne Text auf Seite ${i + 1} von ${pageImages.length}...`);
                const res = await Tesseract.recognize(pageImages[i].dataUrl, 'deu+fra+ita+eng', {
                    logger: (m) => {
                        if (m && m.status) {
                            const pct = typeof m.progress === 'number' ? ` (${Math.round(m.progress * 100)}%)` : '';
                            onProgress(`Lokales OCR (Seite ${i + 1}/${pageImages.length}): ${m.status}${pct}`);
                        }
                    }
                });
                const pageText = String(res?.data?.text || '').trim();
                pagesArray.push(pageText);
                fullText += `\n\n=== SEITE ${i + 1} (OCR) ===\n\n` + pageText;
            }
        }
    } finally {
        if (worker && typeof worker.terminate === 'function') {
            try { await worker.terminate(); } catch (e) {}
        }
    }

    return {
        fullText: fullText.trim(),
        pagesArray
    };
};

module.exports = {
    getLocalTodayStr,
    makeUniqueBookingId,
    parseSignedAmountSafe,
    parseAmountSafe,
    parseOptionalNumber,
    normalizeIsoDate,
    normalizeFingerprintText,
    escapeRegex,
    KNOWN_CH_PENSION_INSTITUTES,
    ALL_FINBUNDLE_TYPES,
    EMPTY_PENSION_DATA,
    detectDocumentProfileLocal,
    sanitizePdfText,
    desanitizeText,
    auditPiiText,
    evaluateTextQuality,
    computeSuggestedBlackoutRects,
    extractPdfDocument,
    renderPdfPagesToImages,
    isSupportedImageFile,
    isSupportedPdfFile,
    readImageFilesAsPages,
    rotateImageDataUrl90,
    enhanceDocumentImageDataUrl,
    convertDataUrlsToPages,
    runLocalTesseractOcr
};
