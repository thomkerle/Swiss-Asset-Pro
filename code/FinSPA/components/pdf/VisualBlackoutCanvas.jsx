// FinSPA/components/pdf/VisualBlackoutCanvas.jsx
// Interactive Visual Blackout Canvas for permanently redacting PII (Name, AHV/SSN/NINO, DOB, Address, Employer)
// on rendered PDF pages or screenshots before sending to Cloud Vision models.
// RC10 Upgrade: Smooth Zoom (35%–350%, Fit / Fit-Width / Presets / Ctrl+Wheel), Pan/Hand Tool (or Spacebar),
// and Fullscreen Mode so fine document details are always crisp and legible before redacting.

const React = require('react');
const { useState, useRef, useEffect, useCallback } = React;

const getRequire = () => { try { return require; } catch (e) { return () => ({}); } };
const safeRequire = getRequire();
const Icon = safeRequire('../Icons.jsx') || (typeof window !== 'undefined' && window.Icon) || (({ name }) => <span>[{name}]</span>);

const ZOOM_STEPS = [0.35, 0.5, 0.75, 1.0, 1.25, 1.5, 2.0, 2.5, 3.0, 3.5];
const MIN_ZOOM = 0.25;
const MAX_ZOOM = 3.5;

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
    const [rectsByPage, setRectsByPage] = useState(() => {
        const init = {};
        (pages || []).forEach((p, idx) => {
            if (Array.isArray(p?.suggestedRedactions) && p.suggestedRedactions.length > 0) {
                init[idx] = p.suggestedRedactions.map(r => ({ ...r }));
            }
        });
        return init;
    });
    const totalSuggestedCount = (pages || []).reduce((sum, p) => sum + (Array.isArray(p?.suggestedRedactions) ? p.suggestedRedactions.length : 0), 0);
    const currentSuggestedCount = Array.isArray(pages[Math.min(activeIndex, Math.max(0, pages.length - 1))]?.suggestedRedactions)
        ? pages[Math.min(activeIndex, Math.max(0, pages.length - 1))].suggestedRedactions.length
        : 0;
    const [draftRect, setDraftRect] = useState(null);
    const [isBaking, setIsBaking] = useState(false);

    // Zoom, Pan & Fullscreen state
    const [zoomMode, setZoomMode] = useState('width'); // 'width' | 'fit' | 'custom'
    const [customScale, setCustomScale] = useState(1.0);
    const [toolMode, setToolMode] = useState('draw'); // 'draw' | 'pan'
    const [isSpacePanning, setIsSpacePanning] = useState(false);
    const [isPanningActive, setIsPanningActive] = useState(false);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [imgDims, setImgDims] = useState({ w: 1200, h: 1600 });
    const [viewportDims, setViewportDims] = useState({ w: 960, h: 520 });

    const canvasRef = useRef(null);
    const viewportRef = useRef(null);
    const loadedImgRef = useRef(null);
    const dragStartRef = useRef(null);
    const panStartRef = useRef(null);

    const safeIndex = Math.min(activeIndex, Math.max(0, pages.length - 1));
    const currentPage = pages[safeIndex] || null;
    const currentRects = rectsByPage[safeIndex] || [];
    const totalBlackoutCount = Object.values(rectsByPage).reduce((sum, list) => sum + (list?.length || 0), 0);

    const effectiveTool = isSpacePanning ? 'pan' : toolMode;

    // Observe viewport container size for responsive Fit / Fit-Width scaling
    useEffect(() => {
        const el = viewportRef.current;
        if (!el) return;
        const measure = () => {
            if (el.clientWidth > 0 && el.clientHeight > 0) {
                setViewportDims({ w: el.clientWidth, h: el.clientHeight });
            }
        };
        measure();
        let ro = null;
        if (typeof ResizeObserver !== 'undefined') {
            ro = new ResizeObserver(measure);
            ro.observe(el);
        }
        window.addEventListener('resize', measure);
        return () => {
            if (ro) ro.disconnect();
            window.removeEventListener('resize', measure);
        };
    }, [isFullscreen]);

    // Compute displayed CSS scale & pixel size
    const fitScale = Math.max(
        MIN_ZOOM,
        Math.min(
            (viewportDims.w - 36) / Math.max(1, imgDims.w),
            (viewportDims.h - 36) / Math.max(1, imgDims.h),
            1.5
        )
    );
    const fitWidthScale = Math.max(
        MIN_ZOOM,
        Math.min(2.5, (viewportDims.w - 40) / Math.max(1, imgDims.w))
    );
    const effectiveScale = zoomMode === 'fit'
        ? fitScale
        : (zoomMode === 'width' ? fitWidthScale : Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, customScale)));

    const displayWidth = Math.max(160, Math.round(imgDims.w * effectiveScale));
    const displayHeight = Math.max(160, Math.round(imgDims.h * effectiveScale));
    const zoomPercent = Math.round(effectiveScale * 100);

    // Keep latest scale in a ref for smooth cursor-anchored wheel zooming
    const scaleRef = useRef(effectiveScale);
    scaleRef.current = effectiveScale;

    const applyZoomAroundPoint = useCallback((nextScaleRaw, anchorClientX = null, anchorClientY = null) => {
        const clamped = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Number(nextScaleRaw.toFixed(3))));
        const vp = viewportRef.current;
        const canvas = canvasRef.current;
        let ratioX = null;
        let ratioY = null;
        let offsetInVpX = null;
        let offsetInVpY = null;

        if (vp && canvas && anchorClientX !== null && anchorClientY !== null) {
            const cRect = canvas.getBoundingClientRect();
            const vpRect = vp.getBoundingClientRect();
            if (cRect.width > 0 && cRect.height > 0) {
                ratioX = Math.max(0, Math.min(1, (anchorClientX - cRect.left) / cRect.width));
                ratioY = Math.max(0, Math.min(1, (anchorClientY - cRect.top) / cRect.height));
                offsetInVpX = anchorClientX - vpRect.left;
                offsetInVpY = anchorClientY - vpRect.top;
            }
        } else if (vp && canvas) {
            const cRect = canvas.getBoundingClientRect();
            const vpRect = vp.getBoundingClientRect();
            const midX = vpRect.left + vpRect.width / 2;
            const midY = vpRect.top + vpRect.height / 2;
            if (cRect.width > 0 && cRect.height > 0) {
                ratioX = Math.max(0, Math.min(1, (midX - cRect.left) / cRect.width));
                ratioY = Math.max(0, Math.min(1, (midY - cRect.top) / cRect.height));
                offsetInVpX = vpRect.width / 2;
                offsetInVpY = vpRect.height / 2;
            }
        }

        setZoomMode('custom');
        setCustomScale(clamped);

        if (vp && ratioX !== null && ratioY !== null) {
            requestAnimationFrame(() => {
                const newCanvas = canvasRef.current;
                if (!newCanvas || !viewportRef.current) return;
                const targetW = Math.max(160, Math.round(imgDims.w * clamped));
                const targetH = Math.max(160, Math.round(imgDims.h * clamped));
                const pad = 16;
                const nextScrollLeft = Math.max(0, (ratioX * targetW) + pad - offsetInVpX);
                const nextScrollTop = Math.max(0, (ratioY * targetH) + pad - offsetInVpY);
                viewportRef.current.scrollLeft = nextScrollLeft;
                viewportRef.current.scrollTop = nextScrollTop;
            });
        }
    }, [imgDims.w, imgDims.h]);

    const handleZoomIn = useCallback(() => {
        const cur = scaleRef.current;
        const next = ZOOM_STEPS.find((s) => s > cur + 0.04) || Math.min(MAX_ZOOM, cur + 0.25);
        applyZoomAroundPoint(next);
    }, [applyZoomAroundPoint]);

    const handleZoomOut = useCallback(() => {
        const cur = scaleRef.current;
        const prev = [...ZOOM_STEPS].reverse().find((s) => s < cur - 0.04) || Math.max(MIN_ZOOM, cur - 0.25);
        applyZoomAroundPoint(prev);
    }, [applyZoomAroundPoint]);

    const handleUndoPage = useCallback(() => {
        setRectsByPage((prev) => {
            const list = prev[safeIndex] || [];
            if (list.length === 0) return prev;
            return { ...prev, [safeIndex]: list.slice(0, -1) };
        });
    }, [safeIndex]);

    const handleClearPage = () => {
        setRectsByPage((prev) => ({ ...prev, [safeIndex]: [] }));
    };

    const handleClearAll = () => {
        setRectsByPage({});
    };

    const handleApplyAutoBlackout = () => {
        setRectsByPage(prev => {
            const next = { ...prev };
            (pages || []).forEach((p, idx) => {
                const sugg = Array.isArray(p?.suggestedRedactions) ? p.suggestedRedactions : [];
                if (sugg.length === 0) return;
                const existing = Array.isArray(next[idx]) ? [...next[idx]] : [];
                sugg.forEach(sr => {
                    const dup = existing.some(ex =>
                        Math.abs(ex.x - sr.x) < 0.02 &&
                        Math.abs(ex.y - sr.y) < 0.012 &&
                        Math.abs(ex.w - sr.w) < 0.03
                    );
                    if (!dup) existing.push({ ...sr });
                });
                next[idx] = existing;
            });
            return next;
        });
    };

    // Ctrl/Cmd + Mouse Wheel smooth zoom inside viewport (normal wheel scrolls document)
    useEffect(() => {
        const vp = viewportRef.current;
        if (!vp) return;
        const onWheel = (e) => {
            if (e.ctrlKey || e.metaKey) {
                e.preventDefault();
                const factor = e.deltaY < 0 ? 1.18 : (1 / 1.18);
                applyZoomAroundPoint(scaleRef.current * factor, e.clientX, e.clientY);
            }
        };
        vp.addEventListener('wheel', onWheel, { passive: false });
        return () => vp.removeEventListener('wheel', onWheel);
    }, [applyZoomAroundPoint, isFullscreen]);

    // Keyboard shortcuts: Space (temporary Pan), +/- (Zoom), 0 (Fit Width), Ctrl+Z (Undo), Esc (exit Fullscreen)
    useEffect(() => {
        const isTypingTarget = (el) => {
            if (!el) return false;
            const tag = (el.tagName || '').toLowerCase();
            return tag === 'input' || tag === 'textarea' || tag === 'select' || el.isContentEditable;
        };
        const onKeyDown = (e) => {
            if (isTypingTarget(e.target)) return;
            if (e.code === 'Space' && !e.repeat) {
                e.preventDefault();
                setIsSpacePanning(true);
                return;
            }
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
                e.preventDefault();
                handleUndoPage();
                return;
            }
            if (e.key === '+' || e.key === '=') {
                e.preventDefault();
                handleZoomIn();
                return;
            }
            if (e.key === '-' || e.key === '_') {
                e.preventDefault();
                handleZoomOut();
                return;
            }
            if (e.key === '0') {
                e.preventDefault();
                setZoomMode('width');
                return;
            }
            if (e.key === 'Escape' && isFullscreen) {
                e.preventDefault();
                e.stopPropagation();
                setIsFullscreen(false);
            }
        };
        const onKeyUp = (e) => {
            if (e.code === 'Space') {
                setIsSpacePanning(false);
            }
        };
        window.addEventListener('keydown', onKeyDown, true);
        window.addEventListener('keyup', onKeyUp);
        return () => {
            window.removeEventListener('keydown', onKeyDown, true);
            window.removeEventListener('keyup', onKeyUp);
        };
    }, [handleUndoPage, handleZoomIn, handleZoomOut, isFullscreen]);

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

        // Draw committed solid black bars (auto-detected PII gets a subtle sky indicator frame in preview only)
        (rects || []).forEach((r) => {
            ctx.fillStyle = '#000000';
            ctx.fillRect(r.x * w, r.y * h, r.w * w, r.h * h);
            if (r.auto) {
                ctx.save();
                ctx.strokeStyle = '#38BDF8';
                ctx.lineWidth = Math.max(1.5, Math.round(w / 600));
                ctx.strokeRect(r.x * w, r.y * h, r.w * w, r.h * h);
                ctx.restore();
            }
        });

        // Draw live drag preview
        if (activeDraft) {
            ctx.save();
            ctx.fillStyle = 'rgba(0, 0, 0, 0.82)';
            ctx.fillRect(activeDraft.x * w, activeDraft.y * h, activeDraft.w * w, activeDraft.h * h);
            ctx.strokeStyle = '#F59E0B';
            ctx.lineWidth = Math.max(2, Math.round(w / 400));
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
                const w = img.naturalWidth || img.width || currentPage.width || 1200;
                const h = img.naturalHeight || img.height || currentPage.height || 1600;
                setImgDims({ w, h });
                redrawCanvas(img, rectsByPage[safeIndex] || [], null);
                if (viewportRef.current) {
                    viewportRef.current.scrollTop = 0;
                    viewportRef.current.scrollLeft = 0;
                }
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
        const isMiddleBtn = e.button === 1;
        const shouldPan = effectiveTool === 'pan' || isMiddleBtn;

        if (shouldPan) {
            if (e.button !== undefined && e.button !== 0 && e.button !== 1) return;
            const vp = viewportRef.current;
            if (!vp) return;
            e.preventDefault();
            if (e.currentTarget.setPointerCapture) {
                try { e.currentTarget.setPointerCapture(e.pointerId); } catch (err) {}
            }
            panStartRef.current = {
                x: e.clientX,
                y: e.clientY,
                scrollLeft: vp.scrollLeft,
                scrollTop: vp.scrollTop
            };
            setIsPanningActive(true);
            return;
        }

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
        if (panStartRef.current) {
            const vp = viewportRef.current;
            if (!vp) return;
            const dx = e.clientX - panStartRef.current.x;
            const dy = e.clientY - panStartRef.current.y;
            vp.scrollLeft = panStartRef.current.scrollLeft - dx;
            vp.scrollTop = panStartRef.current.scrollTop - dy;
            return;
        }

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
        if (panStartRef.current) {
            panStartRef.current = null;
            setIsPanningActive(false);
            return;
        }
        if (!dragStartRef.current) return;
        const start = dragStartRef.current;
        dragStartRef.current = null;
        const pt = getNormalizedCoords(e) || start;
        const x = Math.min(start.x, pt.x);
        const y = Math.min(start.y, pt.y);
        const w = Math.abs(pt.x - start.x);
        const h = Math.abs(pt.y - start.y);
        setDraftRect(null);

        // Allow fine precision redactions when zoomed in (0.25% threshold)
        if (w >= 0.0025 && h >= 0.0025) {
            setRectsByPage((prev) => ({
                ...prev,
                [safeIndex]: [...(prev[safeIndex] || []), { x, y, w, h }]
            }));
        }
    };

    const handleConfirmSend = async () => {
        setIsBaking(true);
        try {
            const bakedPages = [];
            for (let i = 0; i < pages.length; i++) {
                const baked = await bakeRedactionsIntoImage(pages[i], rectsByPage[i] || []);
                bakedPages.push(baked);
            }
            setIsFullscreen(false);
            onConfirm(bakedPages);
        } finally {
            setIsBaking(false);
        }
    };

    if (!currentPage) return null;

    const canvasCursorCls = effectiveTool === 'pan'
        ? (isPanningActive ? 'cursor-grabbing' : 'cursor-grab')
        : 'cursor-crosshair';

    return (
        <div
            className={
                isFullscreen
                    ? 'fixed inset-0 z-[220] bg-slate-950/95 backdrop-blur-sm p-2.5 sm:p-4 flex flex-col gap-2.5'
                    : 'flex flex-col w-full max-w-6xl mx-auto gap-3'
            }
        >
            {/* Top Privacy Instruction Banner (compact single-line in Fullscreen for max canvas space) */}
            {isFullscreen ? (
                <div className="bg-amber-950/60 border border-amber-700/50 rounded-xl px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 shrink-0">
                    <div className="flex items-center gap-2 min-w-0">
                        <Icon name="Shield" size={16} className="text-amber-400 shrink-0" />
                        <span className="font-bold text-amber-200 text-xs truncate">
                            {_t('pdfBlackoutTitle', 'Visuelle Schwärzung (Visual Blackout) vor Vision-KI')} ({selectedModel})
                        </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1 text-[10px] font-bold">
                        <span className="px-1.5 py-0.5 rounded bg-slate-900 text-white">■ Name</span>
                        <span className="px-1.5 py-0.5 rounded bg-slate-900 text-white">■ AHV / ID</span>
                        <span className="px-1.5 py-0.5 rounded bg-slate-900 text-white">■ Geb.-Datum</span>
                        <span className="px-1.5 py-0.5 rounded bg-slate-900 text-white">■ Adresse / Police</span>
                    </div>
                </div>
            ) : (
                <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700/50 rounded-2xl p-3.5 space-y-2 shrink-0">
                    <div className="flex items-start gap-3">
                        <div className="text-amber-600 dark:text-amber-400 mt-0.5 shrink-0">
                            <Icon name="Shield" size={20} />
                        </div>
                        <div className="flex-1 min-w-0">
                            <h4 className="font-bold text-amber-900 dark:text-amber-200 text-sm">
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
                        <span className="px-2 py-0.5 rounded-md bg-slate-900 text-white">■ AHV / SSN / ID</span>
                        <span className="px-2 py-0.5 rounded-md bg-slate-900 text-white">■ Geburtsdatum</span>
                        <span className="px-2 py-0.5 rounded-md bg-slate-900 text-white">■ Adresse / PLZ</span>
                        <span className="px-2 py-0.5 rounded-md bg-slate-900 text-white">■ Arbeitgeber / Policen-Nr.</span>
                    </div>
                </div>
            )}

            {/* Main Toolbar: Multi-Page, Tool Mode (Draw / Pan), Zoom Controls, Fullscreen & Undo/Clear */}
            <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl px-3 py-2 flex flex-wrap items-center justify-between gap-2 shadow-xs shrink-0">
                {/* Left: Page navigation */}
                <div className="flex flex-wrap items-center gap-1">
                    {pages.length > 1 && (
                        <>
                            <button
                                type="button"
                                disabled={safeIndex === 0}
                                onClick={() => setActiveIndex((i) => Math.max(0, i - 1))}
                                className="p-1.5 rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 disabled:opacity-40 hover:border-blue-400 hover:text-blue-600 cursor-pointer transition-colors"
                                title={_t('btnPrev', 'Zurück')}
                            >
                                <Icon name="ChevronLeft" size={14} />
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
                                            className={`px-2 py-1 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                                                isActive
                                                    ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                                                    : 'bg-gray-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-gray-200 dark:border-slate-700 hover:border-blue-400'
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
                                className="p-1.5 rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 disabled:opacity-40 hover:border-blue-400 hover:text-blue-600 cursor-pointer transition-colors"
                                title={_t('btnNext', 'Weiter')}
                            >
                                <Icon name="ChevronRight" size={14} />
                            </button>
                            <div className="h-5 w-px bg-gray-200 dark:bg-slate-700 mx-1 hidden sm:block" />
                        </>
                    )}

                    {/* Tool Switcher: Draw Blackout vs. Hand/Pan */}
                    <div className="inline-flex items-center bg-gray-100 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-lg p-0.5">
                        <button
                            type="button"
                            onClick={() => setToolMode('draw')}
                            className={`px-2.5 py-1 rounded-md text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                                effectiveTool === 'draw'
                                    ? 'bg-blue-600 text-white shadow-xs'
                                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                            }`}
                            title={_t('pdfBlackoutToolDraw', 'Schwärzen (Rechteck ziehen)')}
                        >
                            <Icon name="Edit3" size={13} />
                            <span className="hidden md:inline">{_t('pdfBlackoutToolDrawShort', 'Schwärzen')}</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setToolMode('pan')}
                            className={`px-2.5 py-1 rounded-md text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                                effectiveTool === 'pan'
                                    ? 'bg-blue-600 text-white shadow-xs'
                                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                            }`}
                            title={_t('pdfBlackoutToolPan', 'Verschieben / Bildausschnitt ziehen (oder Leertaste gedrückt halten)')}
                        >
                            <Icon name="Move" size={13} />
                            <span className="hidden md:inline">{_t('pdfBlackoutToolPanShort', 'Verschieben')}</span>
                        </button>
                    </div>
                </div>

                {/* Center: Zoom Controls (- / % / + / Fit / Width / 150% / 200% / Fullscreen) */}
                <div className="flex flex-wrap items-center gap-1">
                    <div className="inline-flex items-center bg-gray-100 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-lg p-0.5 gap-0.5">
                        <button
                            type="button"
                            onClick={handleZoomOut}
                            disabled={effectiveScale <= MIN_ZOOM + 0.01}
                            className="p-1.5 rounded-md text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-700 disabled:opacity-35 cursor-pointer transition-colors"
                            title={_t('pdfBlackoutZoomOut', 'Verkleinern (-)')}
                        >
                            <Icon name="Minus" size={13} />
                        </button>
                        <span
                            className="px-2 text-xs font-mono font-black text-slate-800 dark:text-slate-100 min-w-[48px] text-center tabular-nums"
                            title={`${displayWidth} × ${displayHeight} px`}
                        >
                            {zoomPercent}%
                        </span>
                        <button
                            type="button"
                            onClick={handleZoomIn}
                            disabled={effectiveScale >= MAX_ZOOM - 0.01}
                            className="p-1.5 rounded-md text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-700 disabled:opacity-35 cursor-pointer transition-colors"
                            title={_t('pdfBlackoutZoomIn', 'Vergrössern (+)')}
                        >
                            <Icon name="Plus" size={13} />
                        </button>
                    </div>

                    <button
                        type="button"
                        onClick={() => setZoomMode('fit')}
                        className={`px-2 py-1.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                            zoomMode === 'fit'
                                ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                                : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-gray-200 dark:border-slate-700 hover:border-blue-400 hover:text-blue-600'
                        }`}
                        title={_t('pdfBlackoutZoomFitTip', 'Ganze Seite einpassen')}
                    >
                        {_t('pdfBlackoutZoomFit', 'Einpassen')}
                    </button>

                    <button
                        type="button"
                        onClick={() => setZoomMode('width')}
                        className={`px-2 py-1.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                            zoomMode === 'width'
                                ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                                : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-gray-200 dark:border-slate-700 hover:border-blue-400 hover:text-blue-600'
                        }`}
                        title={_t('pdfBlackoutZoomWidthTip', 'An Fensterbreite anpassen (0)')}
                    >
                        {_t('pdfBlackoutZoomWidth', 'Breite')}
                    </button>

                    {[1.5, 2.0].map((preset) => {
                        const isPresetActive = zoomMode === 'custom' && Math.abs(customScale - preset) < 0.03;
                        return (
                            <button
                                key={preset}
                                type="button"
                                onClick={() => applyZoomAroundPoint(preset)}
                                className={`hidden sm:inline-flex px-2 py-1.5 rounded-lg text-[11px] font-mono font-bold border transition-colors cursor-pointer ${
                                    isPresetActive
                                        ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                                        : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-gray-200 dark:border-slate-700 hover:border-blue-400 hover:text-blue-600'
                                }`}
                            >
                                {Math.round(preset * 100)}%
                            </button>
                        );
                    })}

                    <button
                        type="button"
                        onClick={() => setIsFullscreen((v) => !v)}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border flex items-center gap-1 transition-colors cursor-pointer ${
                            isFullscreen
                                ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                                : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-gray-200 dark:border-slate-700 hover:border-blue-400 hover:text-blue-600'
                        }`}
                        title={isFullscreen ? _t('pdfBlackoutExitFullscreen', 'Vollbild beenden (Esc)') : _t('pdfBlackoutFullscreen', 'Vollbild für maximale Details')}
                    >
                        <Icon name={isFullscreen ? 'Minimize2' : 'Maximize2'} size={13} />
                        <span className="hidden lg:inline">
                            {isFullscreen ? _t('pdfBlackoutExitFullscreenShort', 'Normal') : _t('pdfBlackoutFullscreenShort', 'Vollbild')}
                        </span>
                    </button>
                </div>

                {/* Right: Auto-Blackout, Undo & Clear */}
                <div className="flex flex-wrap items-center gap-1.5">
                    {totalSuggestedCount > 0 && (
                        <button
                            type="button"
                            onClick={handleApplyAutoBlackout}
                            className="px-2.5 py-1.5 rounded-lg border border-sky-300 dark:border-sky-700 bg-sky-50 dark:bg-sky-950/40 text-xs font-bold text-sky-800 dark:text-sky-200 hover:bg-sky-100 dark:hover:bg-sky-900/50 flex items-center gap-1.5 cursor-pointer transition-colors"
                            title={_t('pdfAutoBlackoutTooltip', 'Erkannte persönliche Daten (Name, Adresse, PLZ/Ort, IBAN, AHV) automatisch vor-schwärzen')}
                        >
                            <Icon name="Sparkles" size={13} className="text-sky-600 dark:text-sky-400" />
                            <span className="hidden sm:inline">{_t('pdfAutoBlackoutBtn', 'Auto-Schwärzen')}</span>
                            <span className="px-1.5 py-0.5 rounded-full bg-sky-600 text-white text-[10px] font-mono">{currentSuggestedCount || totalSuggestedCount}</span>
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={handleUndoPage}
                        disabled={currentRects.length === 0}
                        className="px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 disabled:opacity-40 hover:border-blue-400 hover:text-blue-600 flex items-center gap-1 cursor-pointer transition-colors"
                        title={`${_t('pdfBlackoutUndo', 'Rückgängig')} (Strg+Z)`}
                    >
                        <Icon name="RotateCcw" size={13} />
                        <span className="hidden sm:inline">{_t('pdfBlackoutUndo', 'Rückgängig')}</span>
                    </button>
                    <button
                        type="button"
                        onClick={handleClearPage}
                        disabled={currentRects.length === 0}
                        className="px-2.5 py-1.5 rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 text-xs font-bold text-rose-700 dark:text-rose-300 disabled:opacity-40 hover:bg-rose-100 dark:hover:bg-rose-900/40 flex items-center gap-1 cursor-pointer transition-colors"
                    >
                        <Icon name="Trash" size={13} />
                        <span className="hidden sm:inline">{_t('pdfBlackoutClearPage', 'Seite leeren')}</span>
                    </button>
                    {pages.length > 1 && totalBlackoutCount > 0 && (
                        <button
                            type="button"
                            onClick={handleClearAll}
                            className="px-2 py-1.5 rounded-lg text-[11px] font-bold text-slate-500 hover:text-rose-600 cursor-pointer"
                        >
                            {_t('pdfBlackoutClearAll', 'Alle leeren')}
                        </button>
                    )}
                </div>
            </div>

            {/* Interactive Scrollable & Zoomable Canvas Viewport */}
            <div className={`bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-2xl overflow-hidden flex flex-col ${isFullscreen ? 'flex-1 min-h-0' : 'h-[56vh] min-h-[380px]'}`}>
                {/* Subtle Viewport Status Strip */}
                <div className="px-3.5 py-1.5 bg-slate-950/80 border-b border-slate-800 text-[11px] text-slate-300 flex flex-wrap items-center justify-between gap-2 shrink-0">
                    <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono truncate">{currentPage.sourceName || `Seite ${safeIndex + 1}`}</span>
                        <span className="text-slate-600 hidden sm:inline">•</span>
                        <span className="font-mono text-slate-400 hidden sm:inline">{imgDims.w}×{imgDims.h}px</span>
                    </div>
                    <span className="text-amber-300 font-semibold truncate">
                        {effectiveTool === 'pan'
                            ? _t('pdfBlackoutPanHint', 'Bildausschnitt ziehen • Loslassen/Werkzeug wechseln zum Schwärzen')
                            : _t('pdfBlackoutZoomDragHint', 'Rechteck ziehen zum Schwärzen • Strg+Mausrad = Zoom • Leertaste = Verschieben')}
                    </span>
                </div>

                {/* Scroll Container (never flex-centers directly so top-left edges stay 100% reachable when zoomed!) */}
                <div
                    ref={viewportRef}
                    className="flex-1 overflow-auto custom-scrollbar relative bg-slate-900/95"
                >
                    <div className="min-w-full min-h-full flex p-4 box-border">
                        <div className="m-auto shrink-0">
                            <canvas
                                ref={canvasRef}
                                onPointerDown={handlePointerDown}
                                onPointerMove={handlePointerMove}
                                onPointerUp={finishDrag}
                                onPointerCancel={finishDrag}
                                style={{
                                    width: `${displayWidth}px`,
                                    height: `${displayHeight}px`
                                }}
                                className={`block rounded-md shadow-2xl border border-slate-700 touch-none select-none bg-white ${canvasCursorCls}`}
                            />
                        </div>
                    </div>
                </div>
            </div>

            {/* Bottom Actions */}
            <div className={`flex flex-wrap justify-between items-center gap-3 pt-0.5 shrink-0 ${isFullscreen ? 'bg-slate-900/90 border border-slate-800 rounded-xl px-4 py-2.5' : ''}`}>
                <span className={`text-xs ${isFullscreen ? 'text-slate-300' : 'text-slate-500 dark:text-slate-400'}`}>
                    {totalBlackoutCount > 0
                        ? `✓ ${totalBlackoutCount} ${_t('pdfBlackoutBoxesReady', 'Schwärzungs-Balken werden dauerhaft ins Bild eingebrannt.')}`
                        : (isCloudModel
                            ? _t('pdfBlackoutNoneWarning', 'Hinweis: Noch keine Balken gezogen. Prüfe, ob persönliche Daten sichtbar sind.')
                            : _t('pdfBlackoutLocalReady', 'Bereit für lokale Vision-Analyse.'))}
                </span>
                <div className="flex items-center gap-2.5">
                    <button
                        type="button"
                        onClick={() => { setIsFullscreen(false); onCancel(); }}
                        disabled={isBaking}
                        className="px-4 py-2 rounded-lg text-slate-700 dark:text-slate-200 font-bold border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-blue-400 hover:text-blue-600 transition-colors cursor-pointer text-xs sm:text-sm disabled:opacity-40"
                    >
                        {_t('btnBack', 'Zurück')}
                    </button>
                    <button
                        type="button"
                        onClick={handleConfirmSend}
                        disabled={isBaking}
                        className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white px-5 py-2 rounded-lg font-bold shadow-xs transition-colors flex items-center gap-2 cursor-pointer text-xs sm:text-sm"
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
