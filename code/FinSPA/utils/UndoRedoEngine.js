/**
 * @file UndoRedoEngine.js
 * @description Lokale In-Memory Undo/Redo-Verlaufs-Engine für FinBundle PRO RC14 (Welle 1).
 * Speichert bis zu 30 tiefe Snapshots von `banks`, `budget`, `recurringBookings`,
 * `scenarios` und `goals` mit optionalem Coalescing für schnelle Tipp-Änderungen.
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

const inferChangeLabel = (patchObj) => {
  if (!patchObj || typeof patchObj !== 'object') return 'Änderung';
  const keys = Object.keys(patchObj);
  if (keys.includes('banks') && keys.length === 1) return 'Portfolio / Buchung';
  if (keys.includes('budget')) return 'Budget';
  if (keys.includes('recurringBookings')) return 'Dauerauftrag';
  if (keys.includes('scenarios')) return 'Szenario';
  if (keys.includes('goals')) return 'Sparziel';
  if (keys.includes('banks')) return 'Portfolio';
  return 'Änderung';
};

const hasTrackedKeys = (patchObj) => {
  if (!patchObj || typeof patchObj !== 'object') return false;
  return ['banks', 'budget', 'recurringBookings', 'scenarios', 'goals'].some(k => Object.prototype.hasOwnProperty.call(patchObj, k));
};

const createUndoRedoStack = (maxSteps = MAX_HISTORY_STEPS) => {
  let past = [];
  let future = [];
  let lastPushAt = 0;
  let lastLabel = '';

  const getState = () => ({
    canUndo: past.length > 0,
    canRedo: future.length > 0,
    undoCount: past.length,
    redoCount: future.length,
    lastUndoLabel: past.length > 0 ? past[past.length - 1].label : '',
    lastRedoLabel: future.length > 0 ? future[future.length - 1].label : ''
  });

  const push = (prevData, label = 'Änderung', allowCoalesce = true) => {
    const now = Date.now();
    if (allowCoalesce && past.length > 0 && label === lastLabel && (now - lastPushAt) < COALESCE_WINDOW_MS) {
      lastPushAt = now;
      return getState();
    }
    const entry = {
      snapshot: extractTrackedState(prevData),
      label: label || 'Änderung',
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
    future.push({
      snapshot: extractTrackedState(currentData),
      label: entry.label,
      timestamp: Date.now()
    });
    lastPushAt = 0;
    lastLabel = '';
    return {
      snapshot: cloneSnapshot(entry.snapshot),
      label: entry.label,
      state: getState()
    };
  };

  const redo = (currentData) => {
    if (future.length === 0) return null;
    const entry = future.pop();
    past.push({
      snapshot: extractTrackedState(currentData),
      label: entry.label,
      timestamp: Date.now()
    });
    lastPushAt = 0;
    lastLabel = '';
    return {
      snapshot: cloneSnapshot(entry.snapshot),
      label: entry.label,
      state: getState()
    };
  };

  const clear = () => {
    past = [];
    future = [];
    lastPushAt = 0;
    lastLabel = '';
    return getState();
  };

  return { push, undo, redo, clear, getState };
};

const UndoRedoEngine = {
  MAX_HISTORY_STEPS,
  COALESCE_WINDOW_MS,
  createUndoRedoStack,
  extractTrackedState,
  inferChangeLabel,
  hasTrackedKeys
};

if (typeof window !== 'undefined') {
  window.FinBundleUndoRedo = UndoRedoEngine;
}

module.exports = UndoRedoEngine;
