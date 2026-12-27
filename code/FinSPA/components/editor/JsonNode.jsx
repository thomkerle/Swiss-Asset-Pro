/**
 * @file JsonNode.jsx
 * @description Ausgelagerter rekursiver JSON-Inspektor-Knoten für die Datensicht (RC10).
 */

const React = require('react');
const { useState } = React;

const loadEditorDep = (keySuffix, relPath) => {
  try {
    if (typeof window !== 'undefined' && window.__FinSPAModules) {
      const keys = Object.keys(window.__FinSPAModules);
      const found = keys.find(k => k === keySuffix || k.endsWith('/' + keySuffix));
      if (found && typeof window.require === 'function') return window.require(found);
    }
  } catch (e) {}
  try { return require(relPath); } catch (e) { return null; }
};

const safeT = (t, key, fallback) => {
  if (!t) return fallback;
  const res = t(key);
  return (res && res !== key) ? res : fallback;
};
const Icon = loadEditorDep('components/Icons.jsx', '../Icons.jsx') || (({ name }) => <span>[{name}]</span>);

const matchesJsonSearch = (key, val, query) => {
    if (!query) return true;
    const q = query.toLowerCase();
    if (String(key).toLowerCase().includes(q)) return true;
    if (val === null || val === undefined) return false;
    if (typeof val !== 'object') return String(val).toLowerCase().includes(q);
    return Object.entries(val).some(([k, v]) => matchesJsonSearch(k, v, q));
};

const JsonNode = ({ label, data, depth = 0, t, searchQuery = '' }) => {
    const [isOpen, setIsOpen] = useState(depth < 2);
    const isObject = data !== null && typeof data === 'object';
    const effectiveOpen = searchQuery ? true : isOpen;
    
    if (searchQuery && !matchesJsonSearch(label, data, searchQuery)) {
        return null;
    }

    const handleCopy = (payload) => {
        navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
        if (typeof window !== 'undefined' && window.showToast) window.showToast(safeT(t, 'msgCopied', "In Zwischenablage kopiert"), "success");
    };

    const renderJsonValue = (val) => {
        if (typeof val === 'number') return <span className="text-orange-500 font-bold">{val}</span>;
        if (typeof val === 'boolean') return <span className="text-purple-500 font-bold">{val ? 'true' : 'false'}</span>;
        if (val === null) return <span className="text-gray-400 italic">null</span>;
        return <span className="text-emerald-600 dark:text-emerald-400">"{String(val)}"</span>;
    };

    if (!isObject) {
        return (
            <div className="flex gap-2 py-0.5 ml-3 text-xs">
                <span className="text-blue-500 font-medium">"{label}":</span>
                {renderJsonValue(data)}
            </div>
        );
    }

    const isArray = Array.isArray(data);
    const childCount = isArray ? data.length : Object.keys(data).length;

    return (
        <div className="ml-3 border-l border-gray-200 dark:border-slate-800 pl-2 my-0.5">
            <div className="flex items-center gap-2 group cursor-pointer" onClick={() => setIsOpen(!isOpen)}>
                <Icon name={effectiveOpen ? "ChevronDown" : "ChevronRight"} size={10} className="text-gray-400" />
                <span className="text-blue-600 dark:text-blue-400 font-bold text-xs uppercase tracking-tighter italic">
                    {label} <span className="text-[10px] text-gray-400 font-normal">({childCount} {isArray ? safeT(t, 'labelEntries', 'Einträge') : safeT(t, 'labelFields', 'Felder')})</span>
                </span>
                <button 
                    onClick={(e) => { e.stopPropagation(); handleCopy(data); }}
                    className="opacity-0 group-hover:opacity-100 bg-gray-100 dark:bg-slate-800 p-1 rounded hover:bg-blue-100 transition-all"
                    title={safeT(t, 'titleCopyBlock', "Diesen Block kopieren")}
                >
                    <Icon name="Copy" size={10} className="text-blue-500" />
                </button>
            </div>
            {effectiveOpen && (
                <div className="mt-0.5">
                    {Object.entries(data).map(([key, value]) => (
                        <JsonNode key={key} label={key} data={value} depth={depth + 1} t={t} searchQuery={searchQuery} />
                    ))}
                </div>
            )}
        </div>
    );
};

// --- KOMPAKTE SPARKLINE FÜR TABLET & DESKTOP (MIT DUAL-OVERLAY & %-PERFORMANCE) ---

module.exports = JsonNode;
