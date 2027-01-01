/**
 * @file CameraDocumentCapture.jsx
 * @description Integrierter Live-Dokumenten-Kamera-Scanner für Android (Capacitor / WebView),
 * Tablet & Desktop-Webcams (FinBundle PRO RC17).
 * - Nutzt die Rückkamera (facingMode: environment) in hoher Auflösung (bis 1920×1080)
 * - Mehrseitige Belege direkt in Folge fotografieren (z.B. PK-Ausweis Seite 1–3)
 * - Blitz/Taschenlampe (wenn vom Gerät unterstützt), Kamerawechsel & Dokument-Kontrast-Optimierung
 * - 1-Tap Fallback auf die native Android-Systemkamera, falls getUserMedia blockiert ist
 * - Saubere Android-Zurück-Integration ('finbundle-android-back') & sofortiges Freigeben des Kamera-Streams
 */

const React = require('react');
const { useState, useEffect, useRef, useCallback } = React;

const getRequire = () => { try { return require; } catch (e) { return () => ({}); } };
const safeRequire = getRequire();
const Icon = safeRequire('../Icons.jsx') || (typeof window !== 'undefined' && window.Icon) || (({ name }) => <span>[{name}]</span>);
const { enhanceDocumentImageDataUrl } = require('./pdfExtractionUtils.js');

const CameraDocumentCapture = ({
    onCancel,
    onComplete,
    onFallbackNativeCamera,
    onFallbackFilePicker,
    initialPageOffset = 0,
    safeT
}) => {
    const tr = (k, fb) => (typeof safeT === 'function' ? safeT(k, fb) : fb);

    const videoRef = useRef(null);
    const streamRef = useRef(null);
    const flashTimerRef = useRef(null);

    const [facingMode, setFacingMode] = useState('environment');
    const [videoDevices, setVideoDevices] = useState([]);
    const [selectedDeviceId, setSelectedDeviceId] = useState('');
    const [cameraError, setCameraError] = useState('');
    const [cameraDiag, setCameraDiag] = useState('');
    const [startStep, setStartStep] = useState('');
    const [isStarting, setIsStarting] = useState(true);
    const [isCapturing, setIsCapturing] = useState(false);
    const [shutterFlash, setShutterFlash] = useState(false);
    const [enhanceDoc, setEnhanceDoc] = useState(true);
    const [torchSupported, setTorchSupported] = useState(false);
    const [torchOn, setTorchOn] = useState(false);
    const [videoRes, setVideoRes] = useState({ w: 0, h: 0 });
    const [capturedPages, setCapturedPages] = useState([]);
    const [retryTick, setRetryTick] = useState(0);

    const stopCurrentStream = useCallback(() => {
        try {
            if (streamRef.current) {
                streamRef.current.getTracks().forEach((track) => {
                    try { track.stop(); } catch (e) {}
                });
                streamRef.current = null;
            }
            if (videoRef.current) {
                videoRef.current.srcObject = null;
            }
        } catch (e) {}
        setTorchOn(false);
        setTorchSupported(false);
    }, []);

    // Android '<' Zurück-Button & Escape schliessen den Kamera-Scanner sauber
    useEffect(() => {
        if (typeof window === 'undefined') return;
        const onBack = (ev) => {
            ev.preventDefault();
            stopCurrentStream();
            if (onCancel) onCancel();
        };
        const onKey = (ev) => {
            if (ev.key === 'Escape') {
                stopCurrentStream();
                if (onCancel) onCancel();
            }
        };
        window.addEventListener('finbundle-android-back', onBack);
        window.addEventListener('keydown', onKey);
        return () => {
            window.removeEventListener('finbundle-android-back', onBack);
            window.removeEventListener('keydown', onKey);
        };
    }, [onCancel, stopCurrentStream]);

    // Kamera-Stream starten (mit striktem Timeout-Schutz gegen Endlos-Spinner auf Android 13 / Unisoc WebViews)
    useEffect(() => {
        let cancelled = false;
        let masterWatchdog = null;
        let videoWatchdog = null;
        let activePhase = 'init';

        const withTimeout = (promise, ms, timeoutCode) => new Promise((resolve, reject) => {
            let settled = false;
            const timer = setTimeout(() => {
                if (settled) return;
                settled = true;
                const err = new Error(timeoutCode || 'Timeout');
                err.name = 'TimeoutError';
                reject(err);
            }, ms);
            Promise.resolve(promise).then(
                (val) => {
                    if (settled) return;
                    settled = true;
                    clearTimeout(timer);
                    resolve(val);
                },
                (err) => {
                    if (settled) return;
                    settled = true;
                    clearTimeout(timer);
                    reject(err);
                }
            );
        });

        const secCtx = typeof window !== 'undefined' ? Boolean(window.isSecureContext) : false;
        const proto = typeof window !== 'undefined' ? String(window.location?.protocol || '') : '';
        const hasCapCam = typeof window !== 'undefined' && Boolean(window.Capacitor?.Plugins?.Camera?.getPhoto);

        const startCamera = async () => {
            stopCurrentStream();
            setIsStarting(true);
            setCameraError('');
            setCameraDiag('');
            setStartStep('1/3 · Berechtigung');

            // Harter Master-Watchdog (8s): verhindert GARANTIERT jeden Endlos-Spinner auf Android-WebViews!
            masterWatchdog = setTimeout(() => {
                if (cancelled) return;
                cancelled = true;
                stopCurrentStream();
                setCameraDiag(`Timeout@${activePhase} · Secure=${secCtx} · Proto=${proto} · CapCam=${hasCapCam}`);
                setCameraError(
                    tr(
                        'pdfCamTimeoutMsg',
                        'Die Live-Kamera der WebView antwortet auf diesem Gerät nicht rechtzeitig. Nutze direkt die native System-Kamera unten.'
                    )
                );
                setIsStarting(false);
            }, 8000);

            // Schritt 1: Android 13 Laufzeit-Berechtigung über @capacitor/camera prüfen/anfordern (max. 3s)
            activePhase = 'permissions';
            try {
                const capCam = typeof window !== 'undefined' && window.Capacitor?.Plugins?.Camera;
                if (capCam && typeof capCam.checkPermissions === 'function') {
                    const st = await withTimeout(capCam.checkPermissions(), 2000, 'checkPermTimeout');
                    if (st && st.camera !== 'granted' && typeof capCam.requestPermissions === 'function') {
                        await withTimeout(capCam.requestPermissions({ permissions: ['camera'] }), 4000, 'reqPermTimeout');
                    }
                } else if (capCam && typeof capCam.requestPermissions === 'function') {
                    await withTimeout(capCam.requestPermissions({ permissions: ['camera'] }), 4000, 'reqPermTimeout');
                }
            } catch (permErr) {}

            if (cancelled) return;

            if (typeof navigator === 'undefined' || !navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
                clearTimeout(masterWatchdog);
                setCameraDiag(`NoMediaDevices · Secure=${secCtx} · Proto=${proto} · CapCam=${hasCapCam}`);
                setCameraError(
                    tr(
                        'pdfCamNoMediaDevices',
                        'Die Live-Kamera (getUserMedia) ist in dieser Umgebung nicht verfügbar. Nutze unten die System-Kamera.'
                    )
                );
                setIsStarting(false);
                return;
            }

            // Schritt 2: Schlanke, schnelle Kamera-Versuche (je max. 3.2s Timeout — kein minutenlanges Hängen!)
            activePhase = 'enumerate';
            setStartStep('2/3 · Kamera suchen');
            let knownCams = [];
            try {
                if (typeof navigator.mediaDevices.enumerateDevices === 'function') {
                    const devs = await withTimeout(navigator.mediaDevices.enumerateDevices(), 1500, 'enumTimeout');
                    knownCams = (devs || []).filter(d => d && d.kind === 'videoinput');
                    if (!cancelled) setVideoDevices(knownCams);
                }
            } catch (enumErr) {}

            if (cancelled) return;

            const attempts = [];
            if (selectedDeviceId) {
                attempts.push({ video: { deviceId: { exact: selectedDeviceId } }, audio: false });
            } else {
                // Max. 2 schnelle, tablet-kompatible Versuche: erst HD-Rückkamera, dann universelles { video: true }
                attempts.push(
                    { video: { facingMode: { ideal: facingMode }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false },
                    { video: true, audio: false }
                );
            }

            let stream = null;
            let lastErr = null;
            activePhase = 'getUserMedia';
            setStartStep('3/3 · Live-Stream starten');

            for (let idx = 0; idx < attempts.length; idx++) {
                if (cancelled) break;
                try {
                    const candidate = await withTimeout(
                        navigator.mediaDevices.getUserMedia(attempts[idx]),
                        3200,
                        `getUserMediaTimeout#${idx + 1}`
                    );
                    if (cancelled) {
                        if (candidate) candidate.getTracks().forEach((t) => { try { t.stop(); } catch (e) {} });
                        return;
                    }
                    if (candidate && candidate.getVideoTracks().length > 0) {
                        stream = candidate;
                        break;
                    }
                } catch (err) {
                    lastErr = err;
                    if (err && (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError')) {
                        break;
                    }
                }
            }

            if (cancelled) {
                if (stream) stream.getTracks().forEach((t) => { try { t.stop(); } catch (e) {} });
                return;
            }

            if (!stream) {
                clearTimeout(masterWatchdog);
                const errName = lastErr?.name || '';
                const errMsg = lastErr?.message || '';
                setCameraDiag(`${errName || 'NoStream'}${errMsg ? `: ${errMsg}` : ''} · Secure=${secCtx} · Cams=${knownCams.length} · CapCam=${hasCapCam}`);
                if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
                    setCameraError(
                        tr(
                            'pdfCamPermissionDenied',
                            'Kamerazugriff wurde verweigert. Bitte erlaube FinBundle in den Android-App-Berechtigungen den Kamerazugriff — oder nutze die System-Kamera.'
                        )
                    );
                } else if (errName === 'TimeoutError') {
                    setCameraError(
                        tr(
                            'pdfCamTimeoutMsg',
                            'Die Live-Kamera der WebView antwortet auf diesem Gerät nicht rechtzeitig. Nutze direkt die native System-Kamera unten.'
                        )
                    );
                } else if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
                    setCameraError(
                        tr(
                            'pdfCamNotFound',
                            'Keine Kamera gefunden (im Android-Emulator ggf. unter AVD Settings → Camera aktivieren). Alternativ System-Kamera nutzen.'
                        )
                    );
                } else {
                    setCameraError(
                        `${tr('pdfCamStartError', 'Kamera konnte nicht gestartet werden')}: ${lastErr?.message || errName || 'Unbekannter Fehler'}`
                    );
                }
                setIsStarting(false);
                return;
            }

            streamRef.current = stream;

            // Geräte-Labels im Hintergrund aktualisieren (nicht blockierend)
            try {
                if (typeof navigator.mediaDevices.enumerateDevices === 'function') {
                    navigator.mediaDevices.enumerateDevices().then((devsAfter) => {
                        if (cancelled) return;
                        const camsAfter = (devsAfter || []).filter(d => d && d.kind === 'videoinput');
                        if (camsAfter.length > 0) setVideoDevices(camsAfter);
                    }).catch(() => {});
                }
            } catch (e) {}

            // Prüfe Taschenlampe / Torch-Unterstützung
            try {
                const videoTrack = stream.getVideoTracks()[0];
                const caps = videoTrack && typeof videoTrack.getCapabilities === 'function' ? videoTrack.getCapabilities() : null;
                setTorchSupported(Boolean(caps && caps.torch));
            } catch (e) {
                setTorchSupported(false);
            }

            activePhase = 'videoPlay';
            const videoEl = videoRef.current;
            if (videoEl) {
                const syncVideoReady = () => {
                    if (cancelled) return;
                    const vw = videoEl.videoWidth || 0;
                    const vh = videoEl.videoHeight || 0;
                    if (vw > 0 && vh > 0) {
                        clearTimeout(masterWatchdog);
                        if (videoWatchdog) clearTimeout(videoWatchdog);
                        setVideoRes({ w: vw, h: vh });
                        setIsStarting(false);
                    }
                };
                videoEl.onloadedmetadata = () => {
                    syncVideoReady();
                    videoEl.play().catch(() => {});
                };
                videoEl.oncanplay = syncVideoReady;
                videoEl.onplaying = syncVideoReady;
                videoEl.setAttribute('playsinline', 'true');
                videoEl.setAttribute('webkit-playsinline', 'true');
                videoEl.muted = true;
                videoEl.srcObject = stream;

                try {
                    await withTimeout(videoEl.play(), 2000, 'videoPlayTimeout');
                    syncVideoReady();
                } catch (playErr) {}

                videoWatchdog = setTimeout(() => {
                    if (cancelled) return;
                    clearTimeout(masterWatchdog);
                    if (videoEl.videoWidth > 0) {
                        setVideoRes({ w: videoEl.videoWidth, h: videoEl.videoHeight });
                        setIsStarting(false);
                    } else {
                        stopCurrentStream();
                        setCameraDiag(`NoVideoFrames · Secure=${secCtx} · Cams=${knownCams.length} · CapCam=${hasCapCam}`);
                        setCameraError(
                            tr(
                                'pdfCamTimeoutMsg',
                                'Die Live-Kamera der WebView antwortet auf diesem Gerät nicht rechtzeitig. Nutze direkt die native System-Kamera unten.'
                            )
                        );
                        setIsStarting(false);
                    }
                }, 2500);
            } else {
                clearTimeout(masterWatchdog);
                setIsStarting(false);
            }
        };

        startCamera();

        return () => {
            cancelled = true;
            if (masterWatchdog) clearTimeout(masterWatchdog);
            if (videoWatchdog) clearTimeout(videoWatchdog);
            if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
            stopCurrentStream();
        };
    }, [facingMode, selectedDeviceId, retryTick, stopCurrentStream]);

    const handleToggleTorch = async () => {
        if (!streamRef.current || !torchSupported) return;
        const videoTrack = streamRef.current.getVideoTracks()[0];
        if (!videoTrack || typeof videoTrack.applyConstraints !== 'function') return;
        const nextVal = !torchOn;
        try {
            await videoTrack.applyConstraints({ advanced: [{ torch: nextVal }] });
            setTorchOn(nextVal);
        } catch (e) {}
    };

    const handleCaptureFrame = async () => {
        const videoEl = videoRef.current;
        if (!videoEl || isCapturing || isStarting || cameraError) return;
        const vw = videoEl.videoWidth || 0;
        const vh = videoEl.videoHeight || 0;
        if (vw < 10 || vh < 10) return;

        setIsCapturing(true);
        setShutterFlash(true);
        if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
        flashTimerRef.current = setTimeout(() => setShutterFlash(false), 160);

        try {
            const canvas = document.createElement('canvas');
            canvas.width = vw;
            canvas.height = vh;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(videoEl, 0, 0, vw, vh);
            let shotUrl = canvas.toDataURL('image/jpeg', 0.93);
            canvas.width = 0;
            canvas.height = 0;

            if (enhanceDoc && typeof enhanceDocumentImageDataUrl === 'function') {
                shotUrl = await enhanceDocumentImageDataUrl(shotUrl);
            }

            setCapturedPages((prev) => [
                ...prev,
                {
                    id: `cam_${Date.now()}_${prev.length}`,
                    dataUrl: shotUrl,
                    mimeType: 'image/jpeg',
                    sourceName: `${tr('pdfCamPagePrefix', 'Kamera-Scan')} ${initialPageOffset + prev.length + 1}`
                }
            ]);
        } catch (err) {
            console.error('[CameraDocumentCapture] Frame capture error:', err);
        } finally {
            setIsCapturing(false);
        }
    };

    const handleRemoveCaptured = (id) => {
        setCapturedPages((prev) => prev.filter((p) => p.id !== id));
    };

    const handleFinish = () => {
        if (capturedPages.length === 0) return;
        stopCurrentStream();
        if (onComplete) onComplete(capturedPages);
    };

    const handleTriggerNativeFallback = () => {
        stopCurrentStream();
        if (onFallbackNativeCamera) onFallbackNativeCamera();
    };

    const overlayNode = (
        <div className="fixed inset-0 z-[230] bg-slate-950 text-white flex flex-col overflow-hidden select-none">
            {/* Top Bar mit Android Edge-to-Edge Safe-Area */}
            <div className="fb-top-bar-safe bg-slate-950/95 border-b border-slate-800/90 shrink-0 z-20">
                <div className="px-3 sm:px-4 h-12 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                        <div className="w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
                            <Icon name="Camera" size={16} className="text-white" />
                        </div>
                        <div className="min-w-0">
                            <div className="text-xs sm:text-sm font-extrabold text-white truncate leading-tight">
                                {tr('pdfCamTitle', 'Dokument-Scanner')}
                            </div>
                            <div className="text-[10px] text-slate-400 font-mono truncate">
                                {videoRes.w > 0
                                    ? `${videoRes.w}×${videoRes.h} • ${facingMode === 'environment' ? tr('pdfCamRear', 'Rückkamera') : tr('pdfCamFront', 'Frontkamera')}`
                                    : tr('pdfCamReadyHint', 'Dokument plan im Rahmen positionieren')}
                            </div>
                        </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                        {/* Dokument-Kontrast-Optimierung Toggle */}
                        <button
                            type="button"
                            onClick={() => setEnhanceDoc((v) => !v)}
                            className={`px-2.5 h-8 rounded-xl border text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors ${
                                enhanceDoc
                                    ? 'bg-emerald-600/25 border-emerald-500/60 text-emerald-300'
                                    : 'bg-slate-800/90 border-slate-700 text-slate-300'
                            }`}
                            title={tr('pdfCamEnhanceTooltip', 'Optimiert Kontrast & Lesbarkeit von Kassenzetteln und Papierbelegen lokal')}
                        >
                            <Icon name="Sparkles" size={12} />
                            <span className="hidden xs:inline">{tr('pdfCamEnhanceShort', 'Kontrast')}</span>
                        </button>

                        {/* Blitz / Taschenlampe (nur wenn Hardware es unterstützt) */}
                        {torchSupported && (
                            <button
                                type="button"
                                onClick={handleToggleTorch}
                                className={`w-8 h-8 rounded-xl border flex items-center justify-center cursor-pointer transition-colors ${
                                    torchOn
                                        ? 'bg-amber-500/25 border-amber-400 text-amber-300'
                                        : 'bg-slate-800/90 border-slate-700 text-slate-300'
                                }`}
                                title={tr('pdfCamTorchToggle', 'Licht / Blitz umschalten')}
                            >
                                <Icon name="Zap" size={14} />
                            </button>
                        )}

                        {/* Kamera wechseln (zykliert durch alle physischen Kameras auf Tablets, sonst Rück/Front) */}
                        <button
                            type="button"
                            onClick={() => {
                                if (videoDevices.length > 1) {
                                    const curIdx = videoDevices.findIndex(d => d.deviceId === selectedDeviceId);
                                    const nextCam = videoDevices[(curIdx + 1) % videoDevices.length];
                                    setSelectedDeviceId(nextCam?.deviceId || '');
                                } else {
                                    setSelectedDeviceId('');
                                    setFacingMode((m) => (m === 'environment' ? 'user' : 'environment'));
                                }
                            }}
                            className="w-8 h-8 rounded-xl bg-slate-800/90 border border-slate-700 text-slate-200 hover:bg-slate-700 flex items-center justify-center cursor-pointer transition-colors"
                            title={tr('pdfCamFlip', 'Kamera wechseln')}
                        >
                            <Icon name="RefreshCw" size={14} />
                        </button>

                        {/* Schliessen */}
                        <button
                            type="button"
                            onClick={() => {
                                stopCurrentStream();
                                if (onCancel) onCancel();
                            }}
                            className="w-8 h-8 rounded-xl bg-slate-800/90 border border-slate-700 text-slate-200 hover:bg-rose-600 hover:border-rose-500 flex items-center justify-center cursor-pointer transition-colors"
                            title={tr('btnClose', 'Schliessen')}
                        >
                            <Icon name="X" size={15} />
                        </button>
                    </div>
                </div>
            </div>

            {/* Live-Viewfinder */}
            <div className="flex-1 relative bg-black flex items-center justify-center overflow-hidden min-h-0">
                <video
                    ref={videoRef}
                    playsInline
                    muted
                    autoPlay
                    className={`w-full h-full object-contain ${cameraError ? 'hidden' : 'block'}`}
                />

                {/* Auslöse-Blitz-Feedback */}
                {shutterFlash && (
                    <div className="absolute inset-0 bg-white/80 pointer-events-none z-20" />
                )}

                {/* Dokument-Ausrichtungsrahmen (Ecken) */}
                {!cameraError && !isStarting && (
                    <div className="absolute inset-0 pointer-events-none flex items-center justify-center p-6 sm:p-10 z-10">
                        <div className="w-full h-full max-w-md max-h-[68vh] relative">
                            <span className="absolute top-0 left-0 w-7 h-7 border-t-2 border-l-2 border-sky-400/90 rounded-tl-xl" />
                            <span className="absolute top-0 right-0 w-7 h-7 border-t-2 border-r-2 border-sky-400/90 rounded-tr-xl" />
                            <span className="absolute bottom-0 left-0 w-7 h-7 border-b-2 border-l-2 border-sky-400/90 rounded-bl-xl" />
                            <span className="absolute bottom-0 right-0 w-7 h-7 border-b-2 border-r-2 border-sky-400/90 rounded-br-xl" />
                        </div>
                    </div>
                )}

                {/* Ladevorgang (mit Schrittanzeige & direktem 1-Tap Wechsel auf native System-Kamera) */}
                {isStarting && !cameraError && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-slate-950/90 p-5 text-center z-20">
                        <Icon name="Loader" size={28} className="animate-spin text-sky-400" />
                        <div className="space-y-1">
                            <div className="text-xs font-bold text-slate-200">
                                {tr('pdfCamStarting', 'Kamera wird aktiviert...')}
                            </div>
                            {startStep && (
                                <div className="text-[10.5px] font-mono text-slate-400">
                                    {startStep}
                                </div>
                            )}
                        </div>
                        {typeof onFallbackNativeCamera === 'function' && (
                            <button
                                type="button"
                                onClick={handleTriggerNativeFallback}
                                className="mt-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-sm"
                            >
                                <Icon name="Camera" size={14} className="text-white" />
                                <span>{tr('pdfCamOpenSystem', 'System-Kamera öffnen')}</span>
                            </button>
                        )}
                    </div>
                )}

                {/* Fehler / Fallback-Hinweis */}
                {cameraError && (
                    <div className="max-w-md mx-auto p-6 text-center space-y-4 z-20">
                        <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-500/15 border border-amber-500/40 text-amber-300 flex items-center justify-center">
                            <Icon name="Camera" size={26} />
                        </div>
                        <div className="space-y-1.5">
                            <h4 className="text-base font-extrabold text-white">
                                {tr('pdfCamUnavailableTitle', 'Live-Kamera nicht verfügbar')}
                            </h4>
                            <p className="text-xs text-slate-300 leading-relaxed">
                                {cameraError}
                            </p>
                            {cameraDiag && (
                                <div className="mt-2 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 font-mono text-[10px] text-amber-300/90 break-all">
                                    {cameraDiag}
                                </div>
                            )}
                        </div>
                        <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                            <button
                                type="button"
                                onClick={() => setRetryTick((x) => x + 1)}
                                className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer"
                            >
                                <Icon name="RefreshCw" size={13} />
                                <span>{tr('pdfCamRetry', 'Erneut versuchen')}</span>
                            </button>
                            {typeof onFallbackNativeCamera === 'function' && (
                                <button
                                    type="button"
                                    onClick={handleTriggerNativeFallback}
                                    className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer shadow-sm"
                                >
                                    <Icon name="Camera" size={14} className="text-white" />
                                    <span>{tr('pdfCamOpenSystem', 'System-Kamera öffnen')}</span>
                                </button>
                            )}
                            {typeof onFallbackFilePicker === 'function' && (
                                <button
                                    type="button"
                                    onClick={() => { stopCurrentStream(); onFallbackFilePicker(); }}
                                    className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer shadow-sm"
                                >
                                    <Icon name="Image" size={14} className="text-white" />
                                    <span>{tr('pdfCamChoosePhoto', 'Foto / Kamera wählen')}</span>
                                </button>
                            )}
                        </div>
                    </div>
                )}
            </div>

            {/* Bottom Controls + Aufgenommene Seiten-Vorschau */}
            <div className="bg-slate-950/95 border-t border-slate-800/90 px-4 pt-3 pb-4 fb-bottom-nav-safe shrink-0 space-y-3 z-20">
                {capturedPages.length > 0 && (
                    <div className="flex items-center gap-2.5 overflow-x-auto no-scrollbar pb-1">
                        {capturedPages.map((p, idx) => (
                            <div key={p.id} className="relative shrink-0 w-14 h-18 rounded-xl overflow-hidden border border-slate-700 bg-slate-900">
                                <img
                                    src={p.dataUrl}
                                    alt={p.sourceName}
                                    className="w-14 h-18 object-cover"
                                />
                                <span className="absolute bottom-0.5 left-0.5 px-1 py-0.2 rounded bg-slate-950/80 text-[9px] font-mono font-bold text-white">
                                    {initialPageOffset + idx + 1}
                                </span>
                                <button
                                    type="button"
                                    onClick={() => handleRemoveCaptured(p.id)}
                                    className="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-slate-950/85 text-white hover:bg-rose-600 flex items-center justify-center cursor-pointer"
                                    title={tr('btnDelete', 'Entfernen')}
                                >
                                    <Icon name="X" size={10} />
                                </button>
                            </div>
                        ))}
                    </div>
                )}

                <div className="flex items-center justify-between gap-3 max-w-lg mx-auto">
                    {/* Links: Fallback System-Kamera */}
                    {typeof onFallbackNativeCamera === 'function' ? (
                        <button
                            type="button"
                            onClick={handleTriggerNativeFallback}
                            className="px-3 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
                            title={tr('pdfCamSystemHint', 'Öffnet die native Android-Kamera-App')}
                        >
                            <Icon name="Image" size={14} />
                            <span>{tr('pdfCamSystemShort', 'System')}</span>
                        </button>
                    ) : (
                        <div className="w-20 shrink-0" />
                    )}

                    {/* Mitte: Grosser Auslöser-Button */}
                    <button
                        type="button"
                        onClick={handleCaptureFrame}
                        disabled={Boolean(cameraError) || isStarting || isCapturing}
                        className="w-16 h-16 rounded-full border-4 border-white/90 bg-white/15 active:scale-90 disabled:opacity-35 flex items-center justify-center transition-transform cursor-pointer shrink-0"
                        title={tr('pdfCamTakePhoto', 'Seite fotografieren')}
                    >
                        <span className={`w-12 h-12 rounded-full transition-colors ${isCapturing ? 'bg-sky-400' : 'bg-white'}`} />
                    </button>

                    {/* Rechts: Übernehmen-Button */}
                    <button
                        type="button"
                        onClick={handleFinish}
                        disabled={capturedPages.length === 0}
                        className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-1.5 shrink-0 transition-colors ${
                            capturedPages.length > 0
                                ? 'bg-blue-600 hover:bg-blue-700 text-white cursor-pointer shadow-sm'
                                : 'bg-slate-800 text-slate-500 border border-slate-800 cursor-not-allowed'
                        }`}
                    >
                        <Icon name="Check" size={14} className={capturedPages.length > 0 ? 'text-white' : ''} />
                        <span>
                            {capturedPages.length > 0
                                ? `${tr('pdfCamUsePhotos', 'Übernehmen')} (${capturedPages.length})`
                                : tr('pdfCamUsePhotos', 'Übernehmen')}
                        </span>
                    </button>
                </div>
            </div>
        </div>
    );

    try {
        const rDom = (typeof window !== 'undefined' && window.ReactDOM) || require('react-dom');
        if (rDom && typeof rDom.createPortal === 'function' && typeof document !== 'undefined' && document.body) {
            return rDom.createPortal(overlayNode, document.body);
        }
    } catch (e) {}
    return overlayNode;
};

module.exports = CameraDocumentCapture;
