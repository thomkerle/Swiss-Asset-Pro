// FinSPA/components/pdf/VisualBlackoutCanvas.jsx
// Interactive Visual Blackout Canvas for permanently redacting PII (Name, AHV, DOB, Address, Employer)
// on rendered PDF pages or screenshots before sending to Cloud Vision models.

const React = require('react');
const { useState, useRef, useEffect, useCallback } = React;

const getRequire = () => { try { return require; } catch (e) { return () => ({}); } };
const safeRequire = getRequire();
const Icon = safeRequire('../Icons.jsx') || window.Icon || (({ name }) => <span>[{name}]</span>);

const loadImageAsync = (src) => new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Bild konnte nicht geladen werden.'));
    img.src = src;
});

const bakeRedactionsIntoImage = async (page, rects) => {
    if (!rects || rects.length === 0) return { ...page };
    const img = await loadImageAsync(page.dataUrl);
    const w = img.naturalWidth || img.width || page.width || 1200;
    const h = img.naturalHeight || img.height || page.height || 1600;

    const offscreen = document.createElement('canvas');
    offscreen.width = w;
    offscreen.height = h;
    const ctx = offscreen.getContext('2d');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);

    // Permanently overwrite selected areas with opaque solid black
    ctx.fillStyle = '#000000';
    rects.forEach((r) => {
        const rx = Math.round(r.x * w);
        const ry = Math.round(r.y * h);
        const rw = Math.round(r.w * w);
        const rh = Math.round(r.h * h);
        ctx.fillRect(rx, ry, rw, rh);
    });

    const redactedDataUrl = offscreen.toDataURL('image/png');
    offscreen.width = 0;
    offscreen.height = 0;

    return {
        ...page,
        dataUrl: redactedDataUrl,
        mimeType: 'image/png',
        width: w,
        height: h,
        redactionCount: rects.length
    };
};

const VisualBlackoutCanvas = ({ pages = [], selectedModel, isCloudModel, onCancel, onConfirm, safeT }) => {
    const _t = safeT || ((_, fb) => fb);
    const [activeIndex, setActiveIndex] = useState(0);
    const [rectsByPage, setRectsByPage] = useState({});
    const [draftRect, setDraftRect] = useState(null);
    const [isBaking, setIsBaking] = useState(false);

    const canvasRef = useRef(null);
    const loadedImgRef = useRef(null);
    const dragStartRef = useRef(null);

    const safeIndex = Math.min(activeIndex, Math.max(0, pages.length - 1));
    const currentPage = pages[safeIndex] || null;
    const currentRects = rectsByPage[safeIndex] || [];

    const totalBlackoutCount = Object.values(rectsByPage).reduce((sum, list) => sum + (list?.length || 0), 0);

    const redrawCanvas = useCallback((img, rects, activeDraft) => {
        const canvas = canvasRef.current;
        if (!canvas || !img) return;

        const w = img.naturalWidth || img.width || 1000;
        const h = img.naturalHeight || img.height || 1400;
        if (canvas.width !== w || canvas.height !== h) {
            canvas.width = w;
            canvas.height = h;
        }

        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);

        // Draw committed solid black bars
        ctx.fillStyle = '#000000';
        (rects || []).forEach((r) => {
            ctx.fillRect(r.x * w, r.y * h, r.w * w, r.h * h);
        });

        // Draw live drag preview
        if (activeDraft) {
            ctx.save();
            ctx.fillStyle = 'rgba(0, 0, 0, 0.82)';
            ctx.fillRect(activeDraft.x * w, activeDraft.y * h, activeDraft.w * w, activeDraft.h * h);
            ctx.strokeStyle = '#F59E0B';
            ctx.lineWidth = Math.max(2, Math.round(w / 350));
            ctx.setLineDash([8, 6]);
            ctx.strokeRect(activeDraft.x * w, activeDraft.y * h, activeDraft.w * w, activeDraft.h * h);
            ctx.restore();
        }
    }, []);

    useEffect(() => {
        let cancelled = false;
        if (!currentPage?.dataUrl) return;
        loadImageAsync(currentPage.dataUrl)
            .then((img) => {
                if (cancelled) return;
                loadedImgRef.current = img;
                redrawCanvas(img, rectsByPage[safeIndex] || [], null);
            })
            .catch(() => {});
        return () => { cancelled = true; };
    }, [currentPage?.dataUrl, safeIndex]);

    useEffect(() => {
        if (loadedImgRef.current) {
            redrawCanvas(loadedImgRef.current, currentRects, draftRect);
        }
    }, [currentRects, draftRect, redrawCanvas]);

    const getNormalizedCoords = (e) => {
        const canvas = canvasRef.current;
        if (!canvas) return null;
        const bounds = canvas.getBoundingClientRect();
        if (bounds.width <= 0 || bounds.height <= 0) return null;
        const nx = Math.max(0, Math.min(1, (e.clientX - bounds.left) / bounds.width));
        const ny = Math.max(0, Math.min(1, (e.clientY - bounds.top) / bounds.height));
        return { x: nx, y: ny };
    };

    const handlePointerDown = (e) => {
        if (e.button !== undefined && e.button !== 0) return;
        const pt = getNormalizedCoords(e);
        if (!pt) return;
        if (e.currentTarget.setPointerCapture) {
            try { e.currentTarget.setPointerCapture(e.pointerId); } catch (err) {}
        }
        dragStartRef.current = pt;
        setDraftRect({ x: pt.x, y: pt.y, w: 0, h: 0 });
    };

    const handlePointerMove = (e) => {
        if (!dragStartRef.current) return;
        const pt = getNormalizedCoords(e);
        if (!pt) return;
        const start = dragStartRef.current;
        const x = Math.min(start.x, pt.x);
        const y = Math.min(start.y, pt.y);
        const w = Math.abs(pt.x - start.x);
        const h = Math.abs(pt.y - start.y);
        setDraftRect({ x, y, w, h });
    };

    const finishDrag = (e) => {
        if (!dragStartRef.current) return;
        const start = dragStartRef.current;
        dragStartRef.current = null;
        const pt = getNormalizedCoords(e) || start;
        const x = Math.min(start.x, pt.x);
        const y = Math.min(start.y, pt.y);
        const w = Math.abs(pt.x - start.x);
        const h = Math.abs(pt.y - start.y);
        setDraftRect(null);

        if (w >= 0.005 && h >= 0.005) {
            setRectsByPage((prev) => ({
                ...prev,
                [safeIndex]: [...(prev[safeIndex] || []), { x, y, w, h }]
            }));
        }
    };

    const handleUndoPage = () => {
        setRectsByPage((prev) => {
            const list = prev[safeIndex] || [];
            if (list.length === 0) return prev;
            return { ...prev, [safeIndex]: list.slice(0, -1) };
        });
    };

    const handleClearPage = () => {
        setRectsByPage((prev) => ({ ...prev, [safeIndex]: [] }));
    };

    const handleClearAll = () => {
        setRectsByPage({});
    };

    const handleConfirmSend = async () => {
        setIsBaking(true);
        try {
            const bakedPages = [];
            for (let i = 0; i < pages.length; i++) {
                const baked = await bakeRedactionsIntoImage(pages[i], rectsByPage[i] || []);
                bakedPages.push(baked);
            }
            onConfirm(bakedPages);
        } finally {
            setIsBaking(false);
        }
    };

    if (!currentPage) return null;

    return (
        <div className="flex flex-col max-w-5xl mx-auto gap-3.5">
            {/* Top Privacy Instruction Banner */}
            <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700/50 rounded-2xl p-4 space-y-2">
                <div className="flex items-start gap-3">
                    <div className="text-amber-600 dark:text-amber-400 mt-0.5 shrink-0">
                        <Icon name="Shield" size={22} />
                    </div>
                    <div className="flex-1">
                        <h4 className="font-bold text-amber-900 dark:text-amber-200 text-sm sm:text-base">
                            {_t('pdfBlackoutTitle', 'Visuelle Schwärzung (Visual Blackout) vor Vision-KI')} ({selectedModel})
                        </h4>
                        <p className="text-xs text-amber-800 dark:text-amber-200/90 leading-relaxed mt-0.5">
                            {isCloudModel
                                ? _t('pdfBlackoutCloudDesc', 'Ziehe mit der Maus schwarze Balken über persönliche Daten (Name, AHV-Nummer, Geburtsdatum, Adresse, Arbeitgeber, Policen-Nr.). Erst das dauerhaft geschwärzte Bild wird an das Cloud-Modell übertragen.')
                                : _t('pdfBlackoutLocalDesc', 'Optional kannst du sensible Bereiche vorab schwärzen. Die Analyse läuft anschliessend lokal über dein Ollama Vision-Modell.')}
                        </p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                    <span className="px-2 py-0.5 rounded-md bg-slate-900 text-white">■ Name / Vorname</span>
                    <span className="px-2 py-0.5 rounded-md bg-slate-900 text-white">■ AHV (756.xxxx)</span>
                    <span className="px-2 py-0.5 rounded-md bg-slate-900 text-white">■ Geburtsdatum</span>
                    <span className="px-2 py-0.5 rounded-md bg-slate-900 text-white">■ Adresse / PLZ</span>
                    <span className="px-2 py-0.5 rounded-md bg-slate-900 text-white">■ Arbeitgeber / Policen-Nr.</span>
                </div>
            </div>

            {/* Toolbar & Multi-page Selector */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 shadow-sm">
                <div className="flex flex-wrap items-center gap-1.5">
                    <button
                        type="button"
                        disabled={safeIndex === 0}
                        onClick={() => setActiveIndex((i) => Math.max(0, i - 1))}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                        ‹ {_t('btnPrev', 'Zurück')}
                    </button>

                    <div className="flex flex-wrap items-center gap-1">
                        {pages.map((p, idx) => {
                            const count = (rectsByPage[idx] || []).length;
                            const isActive = idx === safeIndex;
                            return (
                                <button
                                    key={idx}
                                    type="button"
                                    onClick={() => setActiveIndex(idx)}
                                    className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                                        isActive
                                            ? 'bg-indigo-600 text-white border-indigo-600'
                                            : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-indigo-400'
                                    }`}
                                >
                                    S. {idx + 1}{count > 0 ? ` (${count}■)` : ''}
                                </button>
                            );
                        })}
                    </div>

                    <button
                        type="button"
                        disabled={safeIndex >= pages.length - 1}
                        onClick={() => setActiveIndex((i) => Math.min(pages.length - 1, i + 1))}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                        {_t('btnNext', 'Weiter')} ›
                    </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <button
                        type="button"
                        onClick={handleUndoPage}
                        disabled={currentRects.length === 0}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center gap-1 cursor-pointer"
                    >
                        <Icon name="RefreshCw" size={13} /> {_t('pdfBlackoutUndo', 'Rückgängig')}
                    </button>
                    <button
                        type="button"
                        onClick={handleClearPage}
                        disabled={currentRects.length === 0}
                        className="px-3 py-1.5 rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 text-xs font-bold text-rose-700 dark:text-rose-300 disabled:opacity-40 hover:bg-rose-100 dark:hover:bg-rose-900/40 flex items-center gap-1 cursor-pointer"
                    >
                        <Icon name="Trash" size={13} /> {_t('pdfBlackoutClearPage', 'Seite leeren')}
                    </button>
                    {pages.length > 1 && totalBlackoutCount > 0 && (
                        <button
                            type="button"
                            onClick={handleClearAll}
                            className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-slate-500 hover:text-rose-600 cursor-pointer"
                        >
                            {_t('pdfBlackoutClearAll', 'Alle leeren')}
                        </button>
                    )}
                </div>
            </div>

            {/* Interactive Canvas Viewport */}
            <div className="bg-slate-900/95 border border-slate-300 dark:border-slate-700 rounded-2xl p-3 flex flex-col items-center justify-center overflow-auto max-h-[54vh] custom-scrollbar">
                <div className="text-[11px] text-slate-300 mb-2 flex items-center gap-2">
                    <span className="font-mono">{currentPage.sourceName || `Seite ${safeIndex + 1}`}</span>
                    <span className="text-slate-500">•</span>
                    <span className="text-amber-300 font-semibold">
                        {_t('pdfBlackoutDragHint', 'Maus gedrückt halten & Rechteck zum Schwärzen ziehen')}
                    </span>
                </div>
                <canvas
                    ref={canvasRef}
                    onPointerDown={handlePointerDown}
                    onPointerMove={handlePointerMove}
                    onPointerUp={finishDrag}
                    onPointerCancel={finishDrag}
                    className="max-w-full max-h-[47vh] w-auto h-auto rounded-lg shadow-2xl border border-slate-700 cursor-crosshair touch-none select-none bg-white"
                />
            </div>

            {/* Bottom Actions */}
            <div className="flex flex-wrap justify-between items-center gap-3 pt-1">
                <span className="text-xs text-slate-500 dark:text-slate-400">
                    {totalBlackoutCount > 0
                        ? `✓ ${totalBlackoutCount} ${_t('pdfBlackoutBoxesReady', 'Schwärzungs-Balken werden dauerhaft ins Bild eingebrannt.')}`
                        : (isCloudModel
                            ? _t('pdfBlackoutNoneWarning', 'Hinweis: Noch keine Balken gezogen. Prüfe, ob persönliche Daten sichtbar sind.')
                            : _t('pdfBlackoutLocalReady', 'Bereit für lokale Vision-Analyse.'))}
                </span>
                <div className="flex items-center gap-2.5">
                    <button
                        type="button"
                        onClick={onCancel}
                        disabled={isBaking}
                        className="px-5 py-2 rounded-xl text-slate-600 dark:text-slate-300 font-bold border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer text-xs sm:text-sm"
                    >
                        {_t('btnBack', 'Zurück')}
                    </button>
                    <button
                        type="button"
                        onClick={handleConfirmSend}
                        disabled={isBaking}
                        className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white px-6 py-2 rounded-xl font-bold shadow-lg transition-all flex items-center gap-2 cursor-pointer text-xs sm:text-sm"
                    >
                        <Icon name="Send" size={15} />
                        {isBaking
                            ? _t('pdfBlackoutBaking', 'Brenne Schwärzung ein...')
                            : (isCloudModel
                                ? _t('pdfBlackoutSendCloud', 'Geschwärzte Bilder an Vision-KI senden')
                                : _t('pdfBlackoutSendLocal', 'Mit lokaler Vision-KI analysieren'))}
                    </button>
                </div>
            </div>
        </div>
    );
};

module.exports = VisualBlackoutCanvas;
