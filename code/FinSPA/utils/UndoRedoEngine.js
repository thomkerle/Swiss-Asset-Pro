/**
 * @file UndoRedoEngine.js
 * @description Lokale In-Memory Undo/Redo-Verlaufs-Engine für FinBundle PRO (RC15 Final).
 * Speichert bis zu 30 tiefe Snapshots von `banks`, `budget`, `recurringBookings`,
 * `scenarios` und `goals` inklusive detaillierter 4-sprachiger Aktions-Erkennung,
 * Verlaufs-Sprung (`undoTo`/`redoTo`) sowie echtem selektivem Undo UND Redo
 * einzelner Buchungen/Salden (inkl. verknüpfter Gegen- und Gebührenbuchungen).
 * 100 % lokal, keine Cloud-Übertragung, null Auswirkung auf das Projekt-JSON-Schema.
 */

const MAX_HISTORY_STEPS = 30;
const COALESCE_WINDOW_MS = 900;

const cloneSnapshot = (obj) => {
  if (obj === undefined || obj === null) return obj;
  try {
    if (typeof structuredClone === 'function') {
      return structuredClone(obj);
    }
  } catch (e) {}
  try {
    return JSON.parse(JSON.stringify(obj));
  } catch (e) {
    return obj;
  }
};

const extractTrackedState = (data) => {
  const d = data || {};
  return {
    banks: cloneSnapshot(d.banks || []),
    budget: cloneSnapshot(d.budget || { incomeSources: [], expenses: [], subscriptions: [] }),
    recurringBookings: cloneSnapshot(d.recurringBookings || []),
    scenarios: cloneSnapshot(d.scenarios || []),
    goals: cloneSnapshot(d.goals || { fire: { target: 0, year: new Date().getFullYear() + 10 } })
  };
};

const UNDO_I18N = {
  de: {
    change: 'Änderung',
    portfolio: 'Portfolio geändert',
    bankAdded: 'Bank hinzugefügt',
    bankDeleted: 'Bank gelöscht',
    catAdded: 'Kategorie hinzugefügt',
    catDeleted: 'Kategorie gelöscht',
    assetAdded: 'Asset hinzugefügt',
    assetDeleted: 'Asset gelöscht',
    renamed: 'Umbenannt',
    bookingAdded: 'Buchung hinzugefügt',
    bookingsAdded: 'Buchungen hinzugefügt',
    bookingDeleted: 'Buchung gelöscht',
    bookingsDeleted: 'Buchungen gelöscht',
    bookingEdited: 'Buchung bearbeitet',
    balanceAdded: 'Stichtags-Saldo gesetzt',
    balanceDeleted: 'Stichtags-Saldo gelöscht',
    balanceEdited: 'Stichtags-Saldo bearbeitet',
    assetUpdated: 'Asset-Eigenschaften geändert',
    budgetIncAdd: 'Budget-Einnahme hinzugefügt',
    budgetIncDel: 'Budget-Einnahme gelöscht',
    budgetExpAdd: 'Budget-Ausgabe hinzugefügt',
    budgetExpDel: 'Budget-Ausgabe gelöscht',
    budgetSubAdd: 'Budget-Abo hinzugefügt',
    budgetSubDel: 'Budget-Abo gelöscht',
    budgetEdited: 'Budget geändert',
    recAdded: 'Dauerauftrag hinzugefügt',
    recDeleted: 'Dauerauftrag gelöscht',
    recEdited: 'Dauerauftrag geändert',
    scenAdded: 'Szenario hinzugefügt',
    scenDeleted: 'Szenario gelöscht',
    scenEdited: 'Szenario geändert',
    goalEdited: 'FIRE- / Sparziel geändert',
    selectiveReverted: 'Einzelaktion rückgängig',
    selectiveRedone: 'Einzelaktion wiederhergestellt'
  },
  en: {
    change: 'Change',
    portfolio: 'Portfolio updated',
    bankAdded: 'Bank added',
    bankDeleted: 'Bank deleted',
    catAdded: 'Category added',
    catDeleted: 'Category deleted',
    assetAdded: 'Asset added',
    assetDeleted: 'Asset deleted',
    renamed: 'Renamed',
    bookingAdded: 'Booking added',
    bookingsAdded: 'Bookings added',
    bookingDeleted: 'Booking deleted',
    bookingsDeleted: 'Bookings deleted',
    bookingEdited: 'Booking edited',
    balanceAdded: 'Balance snapshot set',
    balanceDeleted: 'Balance snapshot deleted',
    balanceEdited: 'Balance snapshot edited',
    assetUpdated: 'Asset properties updated',
    budgetIncAdd: 'Budget income added',
    budgetIncDel: 'Budget income deleted',
    budgetExpAdd: 'Budget expense added',
    budgetExpDel: 'Budget expense deleted',
    budgetSubAdd: 'Subscription added',
    budgetSubDel: 'Subscription deleted',
    budgetEdited: 'Budget updated',
    recAdded: 'Recurring booking added',
    recDeleted: 'Recurring booking deleted',
    recEdited: 'Recurring booking updated',
    scenAdded: 'Scenario added',
    scenDeleted: 'Scenario deleted',
    scenEdited: 'Scenario updated',
    goalEdited: 'FIRE / Savings goal updated',
    selectiveReverted: 'Single action reverted',
    selectiveRedone: 'Single action restored'
  },
  fr: {
    change: 'Modification',
    portfolio: 'Portefeuille modifié',
    bankAdded: 'Banque ajoutée',
    bankDeleted: 'Banque supprimée',
    catAdded: 'Catégorie ajoutée',
    catDeleted: 'Catégorie supprimée',
    assetAdded: 'Actif ajouté',
    assetDeleted: 'Actif supprimé',
    renamed: 'Renommé',
    bookingAdded: 'Écriture ajoutée',
    bookingsAdded: 'Écritures ajoutées',
    bookingDeleted: 'Écriture supprimée',
    bookingsDeleted: 'Écritures supprimées',
    bookingEdited: 'Écriture modifiée',
    balanceAdded: 'Solde défini',
    balanceDeleted: 'Solde supprimé',
    balanceEdited: 'Solde modifié',
    assetUpdated: 'Propriétés de l\'actif modifiées',
    budgetIncAdd: 'Revenu budgétaire ajouté',
    budgetIncDel: 'Revenu budgétaire supprimé',
    budgetExpAdd: 'Dépense budgétaire ajoutée',
    budgetExpDel: 'Dépense budgétaire supprimée',
    budgetSubAdd: 'Abonnement ajouté',
    budgetSubDel: 'Abonnement supprimé',
    budgetEdited: 'Budget modifié',
    recAdded: 'Ordre permanent ajouté',
    recDeleted: 'Ordre permanent supprimé',
    recEdited: 'Ordre permanent modifié',
    scenAdded: 'Scénario ajouté',
    scenDeleted: 'Scénario supprimé',
    scenEdited: 'Scénario modifié',
    goalEdited: 'Objectif FIRE / épargne modifié',
    selectiveReverted: 'Action individuelle annulée',
    selectiveRedone: 'Action individuelle restaurée'
  },
  it: {
    change: 'Modifica',
    portfolio: 'Portafoglio modificato',
    bankAdded: 'Banca aggiunta',
    bankDeleted: 'Banca eliminata',
    catAdded: 'Categoria aggiunta',
    catDeleted: 'Categoria eliminata',
    assetAdded: 'Asset aggiunto',
    assetDeleted: 'Asset eliminato',
    renamed: 'Rinominato',
    bookingAdded: 'Registrazione aggiunta',
    bookingsAdded: 'Registrazioni aggiunte',
    bookingDeleted: 'Registrazione eliminata',
    bookingsDeleted: 'Registrazioni eliminate',
    bookingEdited: 'Registrazione modificata',
    balanceAdded: 'Saldo impostato',
    balanceDeleted: 'Saldo eliminato',
    balanceEdited: 'Saldo modificato',
    assetUpdated: 'Proprietà asset modificate',
    budgetIncAdd: 'Entrata budget aggiunta',
    budgetIncDel: 'Entrata budget eliminata',
    budgetExpAdd: 'Uscita budget aggiunta',
    budgetExpDel: 'Uscita budget eliminata',
    budgetSubAdd: 'Abbonamento aggiunto',
    budgetSubDel: 'Abbonamento eliminato',
    budgetEdited: 'Budget modificato',
    recAdded: 'Ordine permanente aggiunto',
    recDeleted: 'Ordine permanente eliminato',
    recEdited: 'Ordine permanente modificato',
    scenAdded: 'Scenario aggiunto',
    scenDeleted: 'Scenario eliminato',
    scenEdited: 'Scenario modificato',
    goalEdited: 'Obiettivo FIRE / risparmio modificato',
    selectiveReverted: 'Singola azione annullata',
    selectiveRedone: 'Singola azione ripristinata'
  }
};

const getDict = (lang) => {
  const code = String(lang || (typeof window !== 'undefined' && window.__finbundleLang) || 'de').slice(0, 2).toLowerCase();
  return UNDO_I18N[code] || UNDO_I18N.de;
};

const flattenNodesMap = (nodes, map = new Map()) => {
  (nodes || []).forEach(n => {
    if (!n || !n.id) return;
    map.set(n.id, n);
    if (Array.isArray(n.children)) flattenNodesMap(n.children, map);
  });
  return map;
};

const shortText = (s, max = 32) => {
  const txt = String(s || '').trim();
  return txt.length > max ? `${txt.slice(0, max - 1)}…` : txt;
};

const formatBookingDetail = (bk, cur) => {
  if (!bk) return '';
  const parts = [];
  if (bk.type) parts.push(bk.type);
  if (bk.amount !== undefined && bk.amount !== null && bk.amount !== '' && Number(bk.amount) !== 0) {
    parts.push(`${Number(bk.amount).toFixed(2)} ${cur || ''}`.trim());
  } else if (bk.date) {
    parts.push(bk.date);
  }
  return parts.join(' ');
};

const inferBanksDiffMeta = (oldBanks, newBanks, L) => {
  const oldMap = flattenNodesMap(oldBanks || []);
  const newMap = flattenNodesMap(newBanks || []);

  // 1. Knoten hinzugefügt?
  const addedNodes = [];
  newMap.forEach((node, id) => { if (!oldMap.has(id)) addedNodes.push(node); });
  if (addedNodes.length > 0) {
    const first = addedNodes[0];
    const kind = first.type === 'bank' ? L.bankAdded : (first.type === 'category' ? L.catAdded : L.assetAdded);
    return { label: first.name ? `${kind} (${shortText(first.name)})` : kind, delta: null };
  }

  // 2. Knoten gelöscht?
  const deletedNodes = [];
  oldMap.forEach((node, id) => { if (!newMap.has(id)) deletedNodes.push(node); });
  if (deletedNodes.length > 0) {
    const first = deletedNodes[0];
    const kind = first.type === 'bank' ? L.bankDeleted : (first.type === 'category' ? L.catDeleted : L.assetDeleted);
    return { label: first.name ? `${kind} (${shortText(first.name)})` : kind, delta: null };
  }

  // 3. Änderungen an bestehenden Assets / Knoten (Buchungen, Salden, Eigenschaften)
  let changedAssetNames = [];
  for (const [id, newNode] of newMap.entries()) {
    const oldNode = oldMap.get(id);
    if (!oldNode) continue;

    if (oldNode.name !== newNode.name && newNode.name) {
      return { label: `${L.renamed} (${shortText(oldNode.name)} → ${shortText(newNode.name)})`, delta: null };
    }

    if (newNode.type === 'asset') {
      const oldB = Array.isArray(oldNode.bookings) ? oldNode.bookings.filter(b => !b?._isAutoValuation) : [];
      const newB = Array.isArray(newNode.bookings) ? newNode.bookings.filter(b => !b?._isAutoValuation) : [];

      if (newB.length > oldB.length) {
        const oldIds = new Set(oldB.map(b => b.id));
        const addedAll = newB.filter(b => !oldIds.has(b.id));
        // Falls dieses Asset nur eine verknüpfte Gegenbuchung erhielt, prüfen ob die Hauptbuchung auf einem anderen Asset liegt
        const hasUnlinkedHere = addedAll.some(b => !b.linkedBookingId);
        if (!hasUnlinkedHere && addedAll.length > 0) {
          const parentIds = new Set(addedAll.map(b => b.linkedBookingId).filter(Boolean));
          let primaryExistsElsewhere = false;
          newMap.forEach((otherNode, otherId) => {
            if (otherId === id || otherNode.type !== 'asset' || !Array.isArray(otherNode.bookings)) return;
            if (otherNode.bookings.some(ob => ob && parentIds.has(ob.id))) primaryExistsElsewhere = true;
          });
          if (primaryExistsElsewhere) continue;
        }
        const primary = addedAll.find(b => !b.linkedBookingId) || addedAll[0];
        const diff = addedAll.length;

        if (primary && (diff === 1 || addedAll.every(b => b.id === primary.id || b.linkedBookingId === primary.id))) {
          // Auch verknüpfte Gebühren-/Gegenbuchungen über alle Assets hinweg mit erfassen (für verlustfreies Redo!)
          const linkedItems = [];
          newMap.forEach((otherNode, otherId) => {
            if (otherNode.type !== 'asset' || !Array.isArray(otherNode.bookings)) return;
            const prevOther = oldMap.get(otherId);
            const prevOtherIds = new Set((prevOther?.bookings || []).map(b => b.id));
            otherNode.bookings.forEach(b => {
              if (!b || b._isAutoValuation || prevOtherIds.has(b.id)) return;
              if (b.linkedBookingId === primary.id) {
                linkedItems.push({ assetId: otherId, booking: cloneSnapshot(b) });
              }
            });
          });

          const det = formatBookingDetail(primary, newNode.currency);
          return {
            label: `${L.bookingAdded} (${shortText(newNode.name)}${det ? ` · ${shortText(det, 28)}` : ''})`,
            delta: {
              op: 'add_booking',
              assetId: newNode.id,
              assetName: newNode.name || '',
              currency: newNode.currency || '',
              itemId: primary.id,
              before: null,
              after: cloneSnapshot(primary),
              linkedItems
            }
          };
        }
        return { label: `${diff} ${L.bookingsAdded} (${shortText(newNode.name)})`, delta: null };
      }

      if (newB.length < oldB.length) {
        const newIds = new Set(newB.map(b => b.id));
        const removedAll = oldB.filter(b => !newIds.has(b.id));
        const diff = removedAll.length;
        if (diff === 1 && removedAll[0]) {
          const removed = removedAll[0];
          const det = formatBookingDetail(removed, newNode.currency);
          return {
            label: `${L.bookingDeleted} (${shortText(newNode.name)}${det ? ` · ${shortText(det, 28)}` : ''})`,
            delta: {
              op: 'delete_booking',
              assetId: newNode.id,
              assetName: newNode.name || '',
              currency: newNode.currency || '',
              itemId: removed.id,
              before: cloneSnapshot(removed),
              after: null,
              linkedItems: []
            }
          };
        }
        return { label: `${diff} ${L.bookingsDeleted} (${shortText(newNode.name)})`, delta: null };
      }

      if (oldB.length === newB.length && JSON.stringify(oldB) !== JSON.stringify(newB)) {
        const oldById = new Map(oldB.map(b => [b.id, b]));
        const changedPairs = [];
        newB.forEach(nb => {
          const ob = oldById.get(nb.id);
          if (ob && JSON.stringify(ob) !== JSON.stringify(nb)) {
            changedPairs.push({ before: ob, after: nb });
          }
        });
        if (changedPairs.length === 1) {
          const pair = changedPairs[0];
          const det = pair.after.subCategory || pair.after.type || pair.after.date || '';
          return {
            label: `${L.bookingEdited} (${shortText(newNode.name)}${det ? ` · ${shortText(det, 24)}` : ''})`,
            delta: {
              op: 'edit_booking',
              assetId: newNode.id,
              assetName: newNode.name || '',
              currency: newNode.currency || '',
              itemId: pair.after.id,
              before: cloneSnapshot(pair.before),
              after: cloneSnapshot(pair.after),
              linkedItems: []
            }
          };
        }
        const edited = newB.find((b, i) => JSON.stringify(b) !== JSON.stringify(oldB[i]));
        const det = edited ? (edited.subCategory || edited.type || edited.date) : '';
        return { label: `${L.bookingEdited} (${shortText(newNode.name)}${det ? ` · ${shortText(det, 24)}` : ''})`, delta: null };
      }

      const oldBal = Array.isArray(oldNode.balances) ? oldNode.balances : [];
      const newBal = Array.isArray(newNode.balances) ? newNode.balances : [];
      if (newBal.length > oldBal.length) {
        const oldIds = new Set(oldBal.map(b => b.id));
        const added = newBal.find(b => !oldIds.has(b.id));
        return {
          label: `${L.balanceAdded} (${shortText(newNode.name)}${added?.date ? ` · ${added.date}` : ''})`,
          delta: added ? {
            op: 'add_balance',
            assetId: newNode.id,
            assetName: newNode.name || '',
            currency: newNode.currency || '',
            itemId: added.id,
            before: null,
            after: cloneSnapshot(added),
            linkedItems: []
          } : null
        };
      }
      if (newBal.length < oldBal.length) {
        const newIds = new Set(newBal.map(b => b.id));
        const removed = oldBal.find(b => !newIds.has(b.id));
        return {
          label: `${L.balanceDeleted} (${shortText(newNode.name)})`,
          delta: removed ? {
            op: 'delete_balance',
            assetId: newNode.id,
            assetName: newNode.name || '',
            currency: newNode.currency || '',
            itemId: removed.id,
            before: cloneSnapshot(removed),
            after: null,
            linkedItems: []
          } : null
        };
      }
      if (JSON.stringify(oldBal) !== JSON.stringify(newBal)) {
        return { label: `${L.balanceEdited} (${shortText(newNode.name)})`, delta: null };
      }

      if (
        oldNode.price !== newNode.price ||
        oldNode.exchangeRate !== newNode.exchangeRate ||
        oldNode.shares !== newNode.shares ||
        oldNode.isPinned !== newNode.isPinned ||
        oldNode.isArchived !== newNode.isArchived ||
        oldNode.isWatchlist !== newNode.isWatchlist ||
        oldNode.ticker !== newNode.ticker ||
        oldNode.isin !== newNode.isin ||
        oldNode.assetClass !== newNode.assetClass ||
        oldNode.currency !== newNode.currency
      ) {
        changedAssetNames.push(shortText(newNode.name));
      }
    }
  }

  if (changedAssetNames.length === 1) {
    return { label: `${L.assetUpdated} (${changedAssetNames[0]})`, delta: null };
  }
  if (changedAssetNames.length > 1) {
    return { label: `${L.assetUpdated} (${changedAssetNames.length} Assets)`, delta: null };
  }
  return { label: L.portfolio, delta: null };
};

const inferListDiffLabel = (oldArr, newArr, addLbl, delLbl, editLbl, nameGetter = (x) => x?.name || x?.title || x?.subCategory || '') => {
  const o = Array.isArray(oldArr) ? oldArr : [];
  const n = Array.isArray(newArr) ? newArr : [];
  if (n.length > o.length) {
    const oldIds = new Set(o.map(x => x?.id));
    const added = n.find(x => !oldIds.has(x?.id)) || n[n.length - 1];
    const nm = shortText(nameGetter(added));
    return nm ? `${addLbl} (${nm})` : addLbl;
  }
  if (n.length < o.length) {
    const newIds = new Set(n.map(x => x?.id));
    const removed = o.find(x => !newIds.has(x?.id));
    const nm = shortText(nameGetter(removed));
    return nm ? `${delLbl} (${nm})` : delLbl;
  }
  const changed = n.find((item, idx) => JSON.stringify(item) !== JSON.stringify(o[idx]));
  const nm = shortText(nameGetter(changed));
  return nm ? `${editLbl} (${nm})` : editLbl;
};

const inferChangeMeta = (patchObj, prevData = null, lang = null) => {
  const L = getDict(lang);
  if (!patchObj || typeof patchObj !== 'object') return { label: L.change, delta: null };
  const keys = Object.keys(patchObj);

  try {
    if (keys.includes('banks')) {
      if (prevData && Array.isArray(prevData.banks)) {
        return inferBanksDiffMeta(prevData.banks, patchObj.banks, L);
      }
      return { label: L.portfolio, delta: null };
    }
    if (keys.includes('budget')) {
      const oldB = prevData?.budget || {};
      const newB = patchObj.budget || {};
      if ((oldB.incomeSources?.length || 0) !== (newB.incomeSources?.length || 0)) {
        return { label: inferListDiffLabel(oldB.incomeSources, newB.incomeSources, L.budgetIncAdd, L.budgetIncDel, L.budgetEdited), delta: null };
      }
      if ((oldB.expenses?.length || 0) !== (newB.expenses?.length || 0)) {
        return { label: inferListDiffLabel(oldB.expenses, newB.expenses, L.budgetExpAdd, L.budgetExpDel, L.budgetEdited), delta: null };
      }
      if ((oldB.subscriptions?.length || 0) !== (newB.subscriptions?.length || 0)) {
        return { label: inferListDiffLabel(oldB.subscriptions, newB.subscriptions, L.budgetSubAdd, L.budgetSubDel, L.budgetEdited), delta: null };
      }
      return { label: L.budgetEdited, delta: null };
    }
    if (keys.includes('recurringBookings')) {
      return { label: inferListDiffLabel(prevData?.recurringBookings, patchObj.recurringBookings, L.recAdded, L.recDeleted, L.recEdited), delta: null };
    }
    if (keys.includes('scenarios')) {
      return { label: inferListDiffLabel(prevData?.scenarios, patchObj.scenarios, L.scenAdded, L.scenDeleted, L.scenEdited), delta: null };
    }
    if (keys.includes('goals')) {
      return { label: L.goalEdited, delta: null };
    }
  } catch (e) {}
  return { label: L.change, delta: null };
};

const inferChangeLabel = (patchObj, prevData = null, lang = null) => {
  return inferChangeMeta(patchObj, prevData, lang).label;
};

const hasTrackedKeys = (patchObj) => {
  if (!patchObj || typeof patchObj !== 'object') return false;
  return ['banks', 'budget', 'recurringBookings', 'scenarios', 'goals'].some(k => Object.prototype.hasOwnProperty.call(patchObj, k));
};

// Selektives Rückgängigmachen einer einzelnen Buchung / eines Saldos (ohne spätere Buchungen zu verlieren!)
const applySelectiveRevert = (currentData, delta, lang = null) => {
  const L = getDict(lang);
  if (!currentData || !delta || !delta.op || !delta.assetId || !delta.itemId) {
    return { applied: false, nextBanks: currentData?.banks || [], label: L.selectiveReverted };
  }

  let applied = false;
  const updateRecursive = (nodes) => (nodes || []).map(n => {
    let copy = { ...n };
    if (n.type === 'asset') {
      if (delta.op === 'add_booking') {
        if (Array.isArray(n.bookings)) {
          const filtered = n.bookings.filter(b => {
            const removeIt = (n.id === delta.assetId && b.id === delta.itemId) || (b.linkedBookingId === delta.itemId);
            if (removeIt) applied = true;
            return !removeIt;
          });
          if (filtered.length !== n.bookings.length) copy.bookings = filtered;
        }
      } else if (delta.op === 'delete_booking' && n.id === delta.assetId && delta.before) {
        const list = Array.isArray(n.bookings) ? [...n.bookings] : [];
        if (!list.some(b => b.id === delta.itemId)) {
          list.push(cloneSnapshot(delta.before));
          copy.bookings = list;
          applied = true;
        }
      } else if (delta.op === 'edit_booking' && n.id === delta.assetId && delta.before) {
        if (Array.isArray(n.bookings) && n.bookings.some(b => b.id === delta.itemId)) {
          copy.bookings = n.bookings.map(b => b.id === delta.itemId ? cloneSnapshot(delta.before) : b);
          applied = true;
        }
      } else if (delta.op === 'add_balance' && n.id === delta.assetId) {
        if (Array.isArray(n.balances)) {
          const filtered = n.balances.filter(b => b.id !== delta.itemId);
          if (filtered.length !== n.balances.length) {
            copy.balances = filtered;
            applied = true;
          }
        }
      } else if (delta.op === 'delete_balance' && n.id === delta.assetId && delta.before) {
        const list = Array.isArray(n.balances) ? [...n.balances] : [];
        if (!list.some(b => b.id === delta.itemId)) {
          list.push(cloneSnapshot(delta.before));
          copy.balances = list;
          applied = true;
        }
      }
    }
    if (Array.isArray(n.children)) copy.children = updateRecursive(n.children);
    return copy;
  });

  const nextBanks = updateRecursive(currentData.banks || []);
  return {
    applied,
    nextBanks,
    label: `${L.selectiveReverted} (${shortText(delta.assetName || '')})`
  };
};

// Selektives Wiederherstellen (Redo) einer einzelnen zuvor selektiv rückgängig gemachten Buchung / eines Saldos!
const applySelectiveRedo = (currentData, delta, lang = null) => {
  const L = getDict(lang);
  if (!currentData || !delta || !delta.op || !delta.assetId || !delta.itemId) {
    return { applied: false, nextBanks: currentData?.banks || [], label: L.selectiveRedone };
  }

  let applied = false;
  const linkedByAsset = new Map();
  (delta.linkedItems || []).forEach(li => {
    if (!li || !li.assetId || !li.booking) return;
    if (!linkedByAsset.has(li.assetId)) linkedByAsset.set(li.assetId, []);
    linkedByAsset.get(li.assetId).push(li.booking);
  });

  const updateRecursive = (nodes) => (nodes || []).map(n => {
    let copy = { ...n };
    if (n.type === 'asset') {
      if (delta.op === 'add_booking') {
        let list = Array.isArray(n.bookings) ? [...n.bookings] : [];
        let changed = false;
        if (n.id === delta.assetId && delta.after && !list.some(b => b.id === delta.itemId)) {
          list.push(cloneSnapshot(delta.after));
          changed = true;
        }
        const linkedHere = linkedByAsset.get(n.id) || [];
        linkedHere.forEach(lb => {
          if (lb && !list.some(b => b.id === lb.id)) {
            list.push(cloneSnapshot(lb));
            changed = true;
          }
        });
        if (changed) {
          copy.bookings = list;
          applied = true;
        }
      } else if (delta.op === 'delete_booking' && n.id === delta.assetId) {
        if (Array.isArray(n.bookings)) {
          const filtered = n.bookings.filter(b => b.id !== delta.itemId);
          if (filtered.length !== n.bookings.length) {
            copy.bookings = filtered;
            applied = true;
          }
        }
      } else if (delta.op === 'edit_booking' && n.id === delta.assetId && delta.after) {
        if (Array.isArray(n.bookings) && n.bookings.some(b => b.id === delta.itemId)) {
          copy.bookings = n.bookings.map(b => b.id === delta.itemId ? cloneSnapshot(delta.after) : b);
          applied = true;
        }
      } else if (delta.op === 'add_balance' && n.id === delta.assetId && delta.after) {
        const list = Array.isArray(n.balances) ? [...n.balances] : [];
        if (!list.some(b => b.id === delta.itemId)) {
          list.push(cloneSnapshot(delta.after));
          copy.balances = list;
          applied = true;
        }
      } else if (delta.op === 'delete_balance' && n.id === delta.assetId) {
        if (Array.isArray(n.balances)) {
          const filtered = n.balances.filter(b => b.id !== delta.itemId);
          if (filtered.length !== n.balances.length) {
            copy.balances = filtered;
            applied = true;
          }
        }
      }
    }
    if (Array.isArray(n.children)) copy.children = updateRecursive(n.children);
    return copy;
  });

  const nextBanks = updateRecursive(currentData.banks || []);
  return {
    applied,
    nextBanks,
    label: `${L.selectiveRedone} (${shortText(delta.assetName || '')})`
  };
};

const createUndoRedoStack = (maxSteps = MAX_HISTORY_STEPS) => {
  let past = [];
  let future = [];
  let lastPushAt = 0;
  let lastLabel = '';
  let seq = 1;

  const toPublicList = (arr) => arr.slice().reverse().map((e, revIdx) => ({
    id: e.id,
    steps: revIdx + 1,
    label: e.label,
    timestamp: e.timestamp,
    mode: e.mode || 'snapshot',
    delta: e.delta || null
  }));

  const getState = () => ({
    canUndo: past.length > 0,
    canRedo: future.length > 0,
    undoCount: past.length,
    redoCount: future.length,
    lastUndoLabel: past.length > 0 ? past[past.length - 1].label : '',
    lastRedoLabel: future.length > 0 ? future[future.length - 1].label : '',
    undoEntries: toPublicList(past),
    redoEntries: toPublicList(future)
  });

  const push = (prevData, label = 'Änderung', allowCoalesce = true, delta = null) => {
    const now = Date.now();
    if (allowCoalesce && !delta && past.length > 0 && label === lastLabel && (now - lastPushAt) < COALESCE_WINDOW_MS) {
      lastPushAt = now;
      return getState();
    }
    const entry = {
      id: `hist_${now}_${seq++}`,
      snapshot: extractTrackedState(prevData),
      label: label || 'Änderung',
      delta: delta ? cloneSnapshot(delta) : null,
      mode: 'snapshot',
      timestamp: now
    };
    past.push(entry);
    if (past.length > maxSteps) {
      past = past.slice(past.length - maxSteps);
    }
    future = [];
    lastPushAt = now;
    lastLabel = entry.label;
    return getState();
  };

  const undo = (currentData) => {
    if (past.length === 0) return null;
    const entry = past.pop();
    const curTracked = extractTrackedState(currentData);
    future.push({
      id: entry.id,
      snapshot: curTracked,
      label: entry.label,
      delta: entry.delta || null,
      mode: 'snapshot',
      timestamp: entry.timestamp
    });
    lastPushAt = 0;
    lastLabel = '';
    return {
      snapshot: cloneSnapshot(entry.snapshot),
      label: entry.label,
      state: getState()
    };
  };

  const undoTo = (steps, currentData) => {
    const count = Math.min(past.length, Math.max(1, Number(steps) || 1));
    if (count === 0) return null;
    let workingState = extractTrackedState(currentData);
    let lastEntry = null;
    for (let i = 0; i < count; i++) {
      const entry = past.pop();
      future.push({
        id: entry.id,
        snapshot: workingState,
        label: entry.label,
        delta: entry.delta || null,
        mode: 'snapshot',
        timestamp: entry.timestamp
      });
      workingState = cloneSnapshot(entry.snapshot);
      lastEntry = entry;
    }
    lastPushAt = 0;
    lastLabel = '';
    return {
      snapshot: workingState,
      label: lastEntry ? lastEntry.label : '',
      steps: count,
      state: getState()
    };
  };

  // Echtes selektives Undo: entfernt den Eintrag aus `past`, passt neuere Snapshots in `past` konsistent an
  // und legt den Eintrag als selektiv wiederherstellbaren Eintrag auf den `future` (Redo) Stack!
  const selectiveUndo = (entryId, currentData, lang = null) => {
    const idx = past.findIndex(e => e.id === entryId);
    if (idx === -1) return null;
    const entry = past[idx];
    if (!entry || !entry.delta) return null;

    const curTracked = extractTrackedState(currentData);
    const rev = applySelectiveRevert(curTracked, entry.delta, lang);
    if (!rev.applied) return { applied: false, label: entry.label, state: getState() };

    const nextTracked = { ...curTracked, banks: rev.nextBanks };

    // Eintrag aus past entfernen
    past.splice(idx, 1);

    // Alle nachfolgenden Snapshots in `past` konsistent nachziehen, damit späteres normales Undo
    // die gezielt entfernte Buchung nicht versehentlich wieder zurückholt!
    for (let k = idx; k < past.length; k++) {
      const patched = applySelectiveRevert(past[k].snapshot, entry.delta, lang);
      if (patched.applied) {
        past[k] = {
          ...past[k],
          snapshot: { ...past[k].snapshot, banks: patched.nextBanks }
        };
      }
    }

    // In den Redo-Stack (`future`) legen, damit Redo / Strg+Y / History-Redo den Eintrag sauber wiederherstellen kann!
    future.push({
      id: entry.id,
      snapshot: curTracked,
      label: entry.label,
      delta: cloneSnapshot(entry.delta),
      mode: 'selective',
      timestamp: entry.timestamp
    });

    lastPushAt = 0;
    lastLabel = '';
    return {
      applied: true,
      snapshot: nextTracked,
      label: entry.label,
      state: getState()
    };
  };

  const applyOneRedoEntry = (entry, workingState, lang = null) => {
    if (entry.mode === 'selective' && entry.delta) {
      const red = applySelectiveRedo(workingState, entry.delta, lang);
      if (red.applied) {
        return { ...workingState, banks: red.nextBanks };
      }
    }
    return cloneSnapshot(entry.snapshot);
  };

  const redo = (currentData, lang = null) => {
    if (future.length === 0) return null;
    const entry = future.pop();
    const curTracked = extractTrackedState(currentData);
    const nextTracked = applyOneRedoEntry(entry, curTracked, lang);
    past.push({
      id: entry.id,
      snapshot: curTracked,
      label: entry.label,
      delta: entry.delta || null,
      mode: 'snapshot',
      timestamp: entry.timestamp
    });
    lastPushAt = 0;
    lastLabel = '';
    return {
      snapshot: nextTracked,
      label: entry.label,
      state: getState()
    };
  };

  const redoTo = (steps, currentData, lang = null) => {
    const count = Math.min(future.length, Math.max(1, Number(steps) || 1));
    if (count === 0) return null;
    let workingState = extractTrackedState(currentData);
    let lastEntry = null;
    for (let i = 0; i < count; i++) {
      const entry = future.pop();
      const nextStateObj = applyOneRedoEntry(entry, workingState, lang);
      past.push({
        id: entry.id,
        snapshot: workingState,
        label: entry.label,
        delta: entry.delta || null,
        mode: 'snapshot',
        timestamp: entry.timestamp
      });
      workingState = nextStateObj;
      lastEntry = entry;
    }
    lastPushAt = 0;
    lastLabel = '';
    return {
      snapshot: workingState,
      label: lastEntry ? lastEntry.label : '',
      steps: count,
      state: getState()
    };
  };

  // Gezieltes selektives Redo eines bestimmten Eintrags mitten aus dem Redo-Verlauf
  const selectiveRedo = (entryId, currentData, lang = null) => {
    const idx = future.findIndex(e => e.id === entryId);
    if (idx === -1) return null;
    const entry = future[idx];
    if (!entry || !entry.delta) return null;

    const curTracked = extractTrackedState(currentData);
    const red = applySelectiveRedo(curTracked, entry.delta, lang);
    if (!red.applied) return { applied: false, label: entry.label, state: getState() };

    const nextTracked = { ...curTracked, banks: red.nextBanks };
    future.splice(idx, 1);

    // Nachfolgende Snapshot-Redo-Einträge ebenfalls konsistent halten
    for (let k = idx; k < future.length; k++) {
      if (future[k].mode !== 'selective') {
        const patched = applySelectiveRedo(future[k].snapshot, entry.delta, lang);
        if (patched.applied) {
          future[k] = {
            ...future[k],
            snapshot: { ...future[k].snapshot, banks: patched.nextBanks }
          };
        }
      }
    }

    past.push({
      id: entry.id,
      snapshot: curTracked,
      label: entry.label,
      delta: cloneSnapshot(entry.delta),
      mode: 'snapshot',
      timestamp: entry.timestamp
    });

    lastPushAt = 0;
    lastLabel = '';
    return {
      applied: true,
      snapshot: nextTracked,
      label: entry.label,
      state: getState()
    };
  };

  const findUndoEntryById = (entryId) => past.find(e => e.id === entryId) || null;

  const clear = () => {
    past = [];
    future = [];
    lastPushAt = 0;
    lastLabel = '';
    return getState();
  };

  return { push, undo, undoTo, selectiveUndo, redo, redoTo, selectiveRedo, findUndoEntryById, clear, getState };
};

const UndoRedoEngine = {
  MAX_HISTORY_STEPS,
  COALESCE_WINDOW_MS,
  createUndoRedoStack,
  extractTrackedState,
  inferChangeMeta,
  inferChangeLabel,
  applySelectiveRevert,
  applySelectiveRedo,
  hasTrackedKeys
};

if (typeof window !== 'undefined') {
  window.FinBundleUndoRedo = UndoRedoEngine;
}

module.exports = UndoRedoEngine;
