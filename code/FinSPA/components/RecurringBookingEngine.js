// FinSPA/components/RecurringBookingEngine.js
// Engine for Automatic / Recurring Bookings (Daueraufträge & Sparpläne)
// and Swiss Securities Fee Booking Builders (Courtage, Stempelsteuer, Sonstige Gebühren).
// Pure JS module with zero external module dependencies (100% ZIP-loader & offline compatible).

const getLocalTodayStr = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const pad2 = (n) => String(n).padStart(2, '0');

const parseIsoLocal = (iso) => {
    const parts = String(iso || '').trim().split('-').map(Number);
    if (parts.length !== 3 || parts.some(isNaN)) {
        const now = new Date();
        return new Date(now.getFullYear(), now.getMonth(), now.getDate());
    }
    return new Date(parts[0], parts[1] - 1, parts[2]);
};

const formatIsoLocal = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;

const getDaysInMonth = (year, month1Based) => new Date(year, month1Based, 0).getDate();

const makeId = (prefix = 'rec') => `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

const parseNumSafe = (v) => {
    if (v === null || v === undefined || v === '') return 0;
    const n = parseFloat(String(v).replace(',', '.'));
    return isFinite(n) ? n : 0;
};

const RECURRING_FREQUENCIES = [
    { id: 'daily', label: 'Täglich', shortLabel: 'Täglich', usesDayMode: false },
    { id: 'weekdays', label: 'Werktags (Mo–Fr)', shortLabel: 'Mo–Fr', usesDayMode: false },
    { id: 'weekly', label: 'Wöchentlich', shortLabel: 'Wöchentl.', usesDayMode: false },
    { id: 'biweekly', label: 'Alle 2 Wochen', shortLabel: '14-tägig', usesDayMode: false },
    { id: 'monthly', label: 'Monatlich', shortLabel: 'Monatl.', usesDayMode: true },
    { id: 'quarterly', label: 'Vierteljährlich', shortLabel: 'Quartal', usesDayMode: true },
    { id: 'semi_annually', label: 'Halbjährlich', shortLabel: 'Halbjährl.', usesDayMode: true },
    { id: 'yearly', label: 'Jährlich', shortLabel: 'Jährlich', usesDayMode: true }
];

const RECURRING_DAY_MODES = [
    { id: 'fixed', label: 'Bestimmter Tag im Monat (z.B. 25.)' },
    { id: 'month_start', label: 'Anfangs Monat (immer am 1.)' },
    { id: 'month_end', label: 'Ende Monat (letzter Tag: 28./29./30./31.)' }
];

const resolveMonthDate = (year, month1Based, dayMode, fixedDay) => {
    const maxDay = getDaysInMonth(year, month1Based);
    let day = 1;
    if (dayMode === 'month_start') {
        day = 1;
    } else if (dayMode === 'month_end') {
        day = maxDay;
    } else {
        const clamped = Math.max(1, Math.min(31, Number(fixedDay) || 1));
        day = Math.min(clamped, maxDay);
    }
    return `${year}-${pad2(month1Based)}-${pad2(day)}`;
};

const addMonthsIso = (year, month1Based, deltaMonths, dayMode, fixedDay) => {
    const zeroIdx = (month1Based - 1) + deltaMonths;
    const nextYear = year + Math.floor(zeroIdx / 12);
    const nextMonth = ((zeroIdx % 12) + 12) % 12 + 1;
    return resolveMonthDate(nextYear, nextMonth, dayMode, fixedDay);
};

const getStepMonths = (freq) => {
    if (freq === 'monthly') return 1;
    if (freq === 'quarterly') return 3;
    if (freq === 'semi_annually') return 6;
    if (freq === 'yearly') return 12;
    return 0;
};

const computeNextOccurrence = (rule, strictlyAfterIso = null) => {
    if (!rule) return null;
    const freq = rule.frequency || 'monthly';
    const dayMode = rule.dayMode || 'fixed';
    const startIso = (rule.startDate && /^\d{4}-\d{2}-\d{2}$/.test(rule.startDate)) ? rule.startDate : getLocalTodayStr();
    const endIso = (rule.endDate && /^\d{4}-\d{2}-\d{2}$/.test(rule.endDate)) ? rule.endDate : null;
    const startObj = parseIsoLocal(startIso);
    const fixedDay = Number(rule.dayOfMonth) || startObj.getDate();

    let candidate = null;
    const stepMonths = getStepMonths(freq);

    if (stepMonths > 0) {
        if (!strictlyAfterIso) {
            let y = startObj.getFullYear();
            let m = startObj.getMonth() + 1;
            candidate = resolveMonthDate(y, m, dayMode, fixedDay);
            if (candidate < startIso) {
                candidate = addMonthsIso(y, m, stepMonths, dayMode, fixedDay);
            }
        } else if (strictlyAfterIso < startIso) {
            candidate = computeNextOccurrence(rule, null);
        } else {
            // Exakt am Startmonat ausrichten, damit Quartals-/Halbjahres-/Jahresregeln nie vom Rhythmus driften
            const startY = startObj.getFullYear();
            const startM = startObj.getMonth() + 1;
            const refObj = parseIsoLocal(strictlyAfterIso);
            const totalMonthsDiff = (refObj.getFullYear() - startY) * 12 + ((refObj.getMonth() + 1) - startM);
            let k = Math.max(0, Math.floor(totalMonthsDiff / stepMonths));
            candidate = addMonthsIso(startY, startM, k * stepMonths, dayMode, fixedDay);
            let safety = 0;
            while ((candidate <= strictlyAfterIso || candidate < startIso) && safety < 24) {
                k += 1;
                candidate = addMonthsIso(startY, startM, k * stepMonths, dayMode, fixedDay);
                safety += 1;
            }
        }
    } else if (freq === 'daily') {
        if (!strictlyAfterIso) {
            candidate = startIso;
        } else {
            const ref = parseIsoLocal(strictlyAfterIso >= startIso ? strictlyAfterIso : startIso);
            if (strictlyAfterIso >= startIso) ref.setDate(ref.getDate() + 1);
            candidate = formatIsoLocal(ref);
        }
    } else if (freq === 'weekdays') {
        const ref = !strictlyAfterIso
            ? parseIsoLocal(startIso)
            : (() => {
                const d = parseIsoLocal(strictlyAfterIso >= startIso ? strictlyAfterIso : startIso);
                if (strictlyAfterIso >= startIso) d.setDate(d.getDate() + 1);
                return d;
            })();
        while (ref.getDay() === 0 || ref.getDay() === 6) {
            ref.setDate(ref.getDate() + 1);
        }
        candidate = formatIsoLocal(ref);
    } else if (freq === 'weekly' || freq === 'biweekly') {
        const stepDays = freq === 'biweekly' ? 14 : 7;
        if (!strictlyAfterIso || strictlyAfterIso < startIso) {
            candidate = startIso;
        } else {
            const dStart = parseIsoLocal(startIso);
            const dAfter = parseIsoLocal(strictlyAfterIso);
            const diffDays = Math.floor((dAfter.getTime() - dStart.getTime()) / (24 * 60 * 60 * 1000));
            const nextSteps = Math.floor(diffDays / stepDays) + 1;
            const nextDate = new Date(dStart.getFullYear(), dStart.getMonth(), dStart.getDate() + nextSteps * stepDays);
            candidate = formatIsoLocal(nextDate);
        }
    } else {
        candidate = startIso;
    }

    if (endIso && candidate && candidate > endIso) return null;
    return candidate;
};

const getUpcomingOccurrences = (rule, count = 3) => {
    const out = [];
    if (!rule) return out;
    let cursor = rule.lastExecutedDate ? computeNextOccurrence(rule, rule.lastExecutedDate) : computeNextOccurrence(rule, null);
    let guard = 0;
    while (cursor && out.length < count && guard < 20) {
        out.push(cursor);
        cursor = computeNextOccurrence(rule, cursor);
        guard++;
    }
    return out;
};

const formatScheduleSummary = (rule) => {
    if (!rule) return '';
    const freqObj = RECURRING_FREQUENCIES.find(f => f.id === rule.frequency) || RECURRING_FREQUENCIES[4];
    if (!freqObj.usesDayMode) return freqObj.label;
    if (rule.dayMode === 'month_start') return `${freqObj.label} (Anfangs Monat, 1.)`;
    if (rule.dayMode === 'month_end') return `${freqObj.label} (Ende Monat)`;
    const day = Number(rule.dayOfMonth) || parseIsoLocal(rule.startDate).getDate();
    return `${freqObj.label} (am ${day}.)`;
};

// ============================================================================
// SCHWEIZER GEBÜHREN- & STEUERBUCHUNGEN (COURTAGE, STEMPELSTEUER, SONSTIGE)
// ============================================================================

const buildSwissFeeBookings = ({
    parentBookingId,
    date,
    courtage,
    stampDuty,
    otherFees,
    withholdingTax,
    additionalTaxRetention,
    bookingExchangeRate = 1,
    baseComment = '',
    recurringRuleId = undefined,
    recurringInstanceKeyPrefix = undefined,
    baseCustomOrder = 0,
    jurisdiction = null,
    txType = 'Kauf'
}) => {
    const entries = [];
    const noteSuffix = baseComment ? ` (${baseComment})` : '';
    const fxRate = Number(bookingExchangeRate) > 0 ? Number(bookingExchangeRate) : 1;
    let offset = 1;

    // Landesspezifische Unterkategorien aus dem aktiven Jurisdiction-Pack auflösen (Fallback: CH-Standard)
    const resolveSubCat = (fieldKey, fallbackSub, fallbackTag) => {
        const pack = jurisdiction || (typeof window !== 'undefined' ? window.__finbundleJurisdiction : null);
        if (pack && pack.tradeCosts) {
            const low = String(txType || '').toLowerCase();
            const bucketKey = (low === 'verkauf' || low === 'sell') ? 'sell' : ((low === 'dividende' || low === 'dividend') ? 'dividend' : 'buy');
            const list = pack.tradeCosts[bucketKey] || [];
            const match = list.find(f => f.key === fieldKey);
            if (match && match.subCategory) {
                const cleanTag = '#' + String(match.subCategory).replace(/[^A-Za-zÄÖÜäöüß0-9]+/g, '');
                return { subCategory: match.subCategory, tag: cleanTag.length > 1 ? cleanTag : fallbackTag };
            }
        }
        return { subCategory: fallbackSub, tag: fallbackTag };
    };

    const pushFee = (val, fieldKey, fallbackSub, fallbackTag) => {
        const amt = Math.abs(parseNumSafe(val));
        if (!(amt > 0)) return;
        const resolved = resolveSubCat(fieldKey, fallbackSub, fallbackTag);
        const bk = {
            id: makeId(`fee_${fieldKey}`),
            date,
            type: 'Gebühr',
            subCategory: resolved.subCategory,
            comment: `${resolved.tag}${noteSuffix}`.trim(),
            amount: Number(amt.toFixed(2)),
            bookingExchangeRate: fxRate,
            linkedBookingId: parentBookingId,
            feeKind: fieldKey,
            customOrder: baseCustomOrder + offset,
            _timestamp: Date.now() + offset
        };
        if (recurringRuleId) bk.recurringRuleId = recurringRuleId;
        if (recurringInstanceKeyPrefix) bk.recurringInstanceKey = `${recurringInstanceKeyPrefix}_fee_${fieldKey}`;
        entries.push(bk);
        offset++;
    };

    pushFee(courtage, 'courtage', 'Courtage', '#Courtage');
    pushFee(stampDuty, 'stampDuty', 'Stempelsteuer', '#Stempelsteuer');
    pushFee(otherFees, 'otherFees', 'Sonstige Gebühren', '#Gebühren');
    pushFee(withholdingTax, 'withholdingTax', 'Quellen-/Verrechnungssteuer', '#Quellensteuer');
    pushFee(additionalTaxRetention, 'additionalTaxRetention', 'Zusätzl. Steuerrückbehalt USA', '#SteuerrückbehaltUSA');

    return entries;
};
const buildTradeFeeBookings = buildSwissFeeBookings;

// ============================================================================
// AUTOMATIC EXECUTION OF DUE RECURRING BOOKINGS ON APP DATE
// ============================================================================

const findAssetInTree = (nodes, assetId) => {
    for (let i = 0; i < (nodes || []).length; i++) {
        const n = nodes[i];
        if (n.id === assetId) return n;
        if (n.children) {
            const found = findAssetInTree(n.children, assetId);
            if (found) return found;
        }
    }
    return null;
};

const processDueRecurringBookings = (projectData, targetDateStr = null) => {
    const todayStr = targetDateStr || getLocalTodayStr();
    const rules = Array.isArray(projectData?.recurringBookings) ? projectData.recurringBookings : [];
    const banks = Array.isArray(projectData?.banks) ? projectData.banks : [];
    const baseCurrency = projectData?.settings?.baseCurrency || 'CHF';

    if (rules.length === 0 || banks.length === 0) {
        return {
            changed: false,
            executedCount: 0,
            executedSummary: [],
            nextBanks: banks,
            nextRecurringBookings: rules
        };
    }

    const bookingsToAppendByAsset = {};
    const executedSummary = [];
    let executedCount = 0;
    let rulesMetadataChanged = false;

    const nextRules = rules.map((rawRule) => {
        const rule = { ...rawRule };
        if (rule.active === false) {
            return rule;
        }

        const asset = findAssetInTree(banks, rule.assetId);
        if (!asset || asset.isArchived) {
            return rule;
        }

        const existingKeys = new Set(
            (asset.bookings || [])
                .map(b => b.recurringInstanceKey)
                .filter(Boolean)
        );

        const targetAsset = rule.targetAssetId ? findAssetInTree(banks, rule.targetAssetId) : null;
        const targetExistingKeys = targetAsset
            ? new Set((targetAsset.bookings || []).map(b => b.recurringInstanceKey).filter(Boolean))
            : new Set();

        let nextDate = rule.lastExecutedDate
            ? computeNextOccurrence(rule, rule.lastExecutedDate)
            : computeNextOccurrence(rule, null);

        let guard = 0;

        while (nextDate && nextDate <= todayStr && guard < 366) {
            const instKey = `${rule.id}_${nextDate}`;
            const isForeign = asset.currency && asset.currency !== baseCurrency;
            const fxRate = isForeign ? (parseNumSafe(rule.bookingExchangeRate) || parseNumSafe(asset.exchangeRate) || 1) : 1;

            if (!existingKeys.has(instKey)) {
                existingKeys.add(instKey);
                if (!bookingsToAppendByAsset[asset.id]) bookingsToAppendByAsset[asset.id] = [];

                const mainId = makeId('autobk');
                let saveType = rule.type || 'Einzahlung';
                let saveCat = rule.subCategory || '';
                const isCreditCardSettlement = asset.assetClass === 'credit_card' && saveType === 'Einzahlung';

                if (saveType === 'Umbuchung') {
                    saveType = 'Auszahlung';
                    saveCat = saveCat || 'Umbuchung Ausgang';
                } else if (isCreditCardSettlement && !saveCat) {
                    saveCat = 'Kartenabrechnung Ausgleich';
                }

                const cleanAmount = Math.abs(parseNumSafe(rule.amount));
                const courtageVal = parseNumSafe(rule.courtage);
                const stampDutyVal = parseNumSafe(rule.stampDuty);
                const otherFeesVal = parseNumSafe(rule.otherFees);
                const withholdingTaxVal = parseNumSafe(rule.withholdingTax);
                const additionalTaxRetentionVal = parseNumSafe(rule.additionalTaxRetention);
                const totalFees = courtageVal + otherFeesVal;
                const totalTaxes = stampDutyVal + withholdingTaxVal + additionalTaxRetentionVal;
                const autoTag = rule.comment && String(rule.comment).includes('#Auto')
                    ? rule.comment
                    : `${rule.comment ? `${rule.comment} ` : ''}${rule.name ? `[${rule.name}] ` : ''}#Auto`.trim();

                const mainBooking = {
                    id: mainId,
                    date: nextDate,
                    type: saveType,
                    subCategory: saveCat || (rule.name || 'Dauerauftrag'),
                    comment: autoTag,
                    amount: Number(cleanAmount.toFixed(2)),
                    shares: parseNumSafe(rule.shares) > 0 ? parseNumSafe(rule.shares) : undefined,
                    price: parseNumSafe(rule.price) > 0 ? parseNumSafe(rule.price) : undefined,
                    courtage: courtageVal > 0 ? courtageVal : undefined,
                    stampDuty: stampDutyVal > 0 ? stampDutyVal : undefined,
                    otherFees: otherFeesVal > 0 ? otherFeesVal : undefined,
                    withholdingTax: withholdingTaxVal > 0 ? withholdingTaxVal : undefined,
                    additionalTaxRetention: additionalTaxRetentionVal > 0 ? additionalTaxRetentionVal : undefined,
                    fees: totalFees > 0 ? Number(totalFees.toFixed(2)) : undefined,
                    taxes: totalTaxes > 0 ? Number(totalTaxes.toFixed(2)) : undefined,
                    bookingExchangeRate: fxRate,
                    recurringRuleId: rule.id,
                    recurringInstanceKey: instKey,
                    _isAutoRecurring: true,
                    _timestamp: Date.now()
                };

                bookingsToAppendByAsset[asset.id].push(mainBooking);

                const activeJurisdiction = (typeof window !== 'undefined' && window.FinBundleJurisdictions?.getActiveJurisdiction)
                    ? window.FinBundleJurisdictions.getActiveJurisdiction(projectData?.settings)
                    : (typeof window !== 'undefined' ? window.__finbundleJurisdiction : null);
                const feeBookings = buildSwissFeeBookings({
                    parentBookingId: mainId,
                    date: nextDate,
                    courtage: ['Kauf', 'Verkauf'].includes(rule.type) ? courtageVal : 0,
                    stampDuty: ['Kauf', 'Verkauf'].includes(rule.type) ? stampDutyVal : 0,
                    otherFees: otherFeesVal,
                    withholdingTax: rule.type === 'Dividende' ? withholdingTaxVal : 0,
                    additionalTaxRetention: rule.type === 'Dividende' ? additionalTaxRetentionVal : 0,
                    bookingExchangeRate: fxRate,
                    baseComment: rule.name || saveCat || '',
                    recurringRuleId: rule.id,
                    recurringInstanceKeyPrefix: instKey,
                    jurisdiction: activeJurisdiction,
                    txType: rule.type || saveType
                });
                feeBookings.forEach(fb => bookingsToAppendByAsset[asset.id].push(fb));

                if (targetAsset && !targetAsset.isArchived) {
                    const targetKey = `${instKey}_target`;
                    if (!targetExistingKeys.has(targetKey)) {
                        targetExistingKeys.add(targetKey);
                        if (!bookingsToAppendByAsset[targetAsset.id]) bookingsToAppendByAsset[targetAsset.id] = [];

                        const isTargetSec = ['stock', 'fund', 'crypto', 'pension_fund', 'pension_3a_fund'].includes(targetAsset.assetClass);
                        const isTargetForeign = targetAsset.currency && targetAsset.currency !== baseCurrency;
                        const targetRate = isTargetForeign ? (parseNumSafe(targetAsset.exchangeRate) || 1) : 1;

                        const totalCashFlowAsset = (rule.type === 'Kauf')
                            ? (cleanAmount + courtageVal + stampDutyVal + otherFeesVal)
                            : (rule.type === 'Verkauf'
                                ? Math.max(0, cleanAmount - courtageVal - stampDutyVal - otherFeesVal)
                                : (rule.type === 'Dividende'
                                    ? Math.max(0, cleanAmount - withholdingTaxVal - additionalTaxRetentionVal - otherFeesVal)
                                    : cleanAmount));
                        const amountInBase = totalCashFlowAsset * fxRate;
                        const finalTargetAmount = targetRate > 0 ? (amountInBase / targetRate) : amountInBase;

                        let targetType = isTargetSec ? 'Kauf' : 'Einzahlung';
                        let targetCat = rule.type === 'Dividende' ? 'Dividenden Eingang' : 'Umbuchung Eingang';
                        if (isCreditCardSettlement || rule.type === 'Kauf') {
                            targetType = 'Auszahlung';
                            targetCat = isCreditCardSettlement
                                ? `Kartenabrechnung ${asset.name}`
                                : `Wertschriftenkauf ${asset.name}`;
                        } else if (rule.type === 'Verkauf') {
                            targetType = 'Einzahlung';
                            targetCat = `Wertschriftenverkauf ${asset.name}`;
                        }

                        bookingsToAppendByAsset[targetAsset.id].push({
                            id: makeId('autotgt'),
                            date: nextDate,
                            type: targetType,
                            subCategory: targetCat,
                            comment: autoTag,
                            amount: Number(finalTargetAmount.toFixed(2)),
                            bookingExchangeRate: isTargetForeign ? targetRate : 1,
                            linkedBookingId: mainId,
                            recurringRuleId: rule.id,
                            recurringInstanceKey: targetKey,
                            _isAutoRecurring: true,
                            _timestamp: Date.now()
                        });
                    }
                }

                executedCount++;
                rule.executionCount = (Number(rule.executionCount) || 0) + 1;
                executedSummary.push({
                    ruleId: rule.id,
                    ruleName: rule.name || saveCat || saveType,
                    assetName: asset.name,
                    date: nextDate,
                    amount: cleanAmount,
                    currency: asset.currency || baseCurrency
                });
            }

            rule.lastExecutedDate = nextDate;
            nextDate = computeNextOccurrence(rule, nextDate);
            rulesMetadataChanged = true;
            guard++;
        }

        if (rule.nextDueDate !== nextDate) {
            rule.nextDueDate = nextDate;
            rulesMetadataChanged = true;
        }

        return rule;
    });

    const hasNewBookings = Object.keys(bookingsToAppendByAsset).length > 0;
    if (!hasNewBookings && !rulesMetadataChanged) {
        return {
            changed: false,
            executedCount: 0,
            executedSummary: [],
            nextBanks: banks,
            nextRecurringBookings: rules
        };
    }

    const applyToTree = (nodes) => (nodes || []).map((n) => {
        const copy = { ...n };
        if (bookingsToAppendByAsset[copy.id] && bookingsToAppendByAsset[copy.id].length > 0) {
            const existing = Array.isArray(copy.bookings) ? [...copy.bookings] : [];
            const maxOrderByDate = {};
            existing.forEach((b) => {
                const cur = Number(b.customOrder || 0);
                if (b.date && (maxOrderByDate[b.date] === undefined || cur > maxOrderByDate[b.date])) {
                    maxOrderByDate[b.date] = cur;
                }
            });
            const appended = bookingsToAppendByAsset[copy.id].map((b) => {
                const nextOrd = (maxOrderByDate[b.date] ?? -1) + 1;
                maxOrderByDate[b.date] = nextOrd;
                return { ...b, customOrder: nextOrd };
            });
            copy.bookings = [...existing, ...appended];
        }
        if (copy.children) copy.children = applyToTree(copy.children);
        return copy;
    });

    return {
        changed: true,
        executedCount,
        executedSummary,
        nextBanks: hasNewBookings ? applyToTree(banks) : banks,
        nextRecurringBookings: nextRules
    };
};

if (typeof window !== 'undefined') {
    window.RecurringBookingEngine = {
        getLocalTodayStr,
        RECURRING_FREQUENCIES,
        RECURRING_DAY_MODES,
        computeNextOccurrence,
        getUpcomingOccurrences,
        formatScheduleSummary,
        buildSwissFeeBookings,
    buildTradeFeeBookings,
        processDueRecurringBookings
    };
}

module.exports = {
    getLocalTodayStr,
    RECURRING_FREQUENCIES,
    RECURRING_DAY_MODES,
    computeNextOccurrence,
    getUpcomingOccurrences,
    formatScheduleSummary,
    buildSwissFeeBookings,
    buildTradeFeeBookings,
    processDueRecurringBookings
};
