/**
 * @file EnvRuntime.js
 * @description Laufzeit-Erkennung (Web, Electron, WebView2, Android/Capacitor)
 * sowie plattformübergreifende Datei-Export- & Share-Bridge (window.finbundleSaveOrShare).
 */

// --- HYBRID ENVIRONMENT & ANDROID CHECK ---
const Env = {
    isCapacitor: () => typeof window !== 'undefined' && Boolean(window.Capacitor && (window.Capacitor.isNativePlatform?.() || window.Capacitor.Plugins)),
    isAndroid: () => {
        if (typeof window === 'undefined') return false;
        const ua = navigator.userAgent || navigator.vendor || window.opera || '';
        const capAndroid = window.Capacitor && typeof window.Capacitor.getPlatform === 'function' && window.Capacitor.getPlatform() === 'android';
        const urlForce = new URLSearchParams(window.location.search).get('android') === 'true';
        return /android/i.test(ua) || Boolean(capAndroid) || urlForce;
    },
    isWebView: () => typeof window !== 'undefined' && Boolean(window.chrome && window.chrome.webview),
    isElectron: () => typeof window !== 'undefined' && Boolean(window.finspaHostAPI || (window.navigator && window.navigator.userAgent.includes('Electron'))),
    isWeb: () => typeof window !== 'undefined' && !window.Capacitor?.isNativePlatform?.() && !(window.chrome && window.chrome.webview)
};

// --- GLOBALE DATEI-EXPORT & SHARE ENGINE FÜR ANDROID, CAPACITOR & DESKTOP ---
const blobToBase64 = (blob) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
        const res = String(reader.result || '');
        resolve(res.includes(',') ? res.split(',')[1] : res);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
});

// Zeigt auf Android ein direktes Touch-Modal, damit navigator.share() / Öffnen garantiert einen frischen User-Gesture-Token hat
const showAndroidExportModal = (blob, fileName, mimeType, savedUri = null) => {
    if (typeof document === 'undefined') return;
    const existing = document.getElementById('finbundle-android-export-modal');
    if (existing) existing.remove();

    const overlay = document.createElement('div');
    overlay.id = 'finbundle-android-export-modal';
    overlay.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,0.75);backdrop-filter:blur(4px);z-index:99999;display:flex;align-items:center;justify-content:center;padding:16px;font-family:system-ui,sans-serif;';

    const card = document.createElement('div');
    card.style.cssText = 'background:#ffffff;color:#0f172a;border-radius:20px;max-width:400px;width:100%;padding:24px;box-shadow:0 25px 50px -12px rgba(0,0,0,0.5);text-align:center;';

    const curLang = (typeof window !== 'undefined' && window.__finbundleLang) || 'de';
    const tr = (k, fb) => i18n?.[curLang]?.[k] || i18n?.['de']?.[k] || fb;
    card.innerHTML = `
        <div style="width:52px;height:52px;border-radius:14px;background:#dbeafe;color:#2563eb;display:flex;align-items:center;justify-content:center;margin:0 auto 14px auto;font-size:24px;font-weight:bold;">📄</div>
        <h3 style="margin:0 0 6px 0;font-size:18px;font-weight:800;color:#0f172a;">${tr('androidFileReady', 'Datei bereit!')}</h3>
        <p style="margin:0 0 16px 0;font-size:12px;color:#64748b;word-break:break-all;font-family:monospace;background:#f1f5f9;padding:8px;border-radius:8px;">${fileName}</p>
        ${savedUri ? `<p style="margin:0 0 16px 0;font-size:11px;color:#10b981;font-weight:700;">${tr('androidPreparedOnDevice', '✓ Auf Gerät vorbereitet')}</p>` : ''}
        <div style="display:flex;flex-direction:column;gap:10px;">
            <button id="fb-btn-share-now" style="width:100%;padding:14px;border:none;border-radius:12px;background:#2563eb;color:white;font-weight:700;font-size:14px;cursor:pointer;">
                ${tr('androidShareOrOpen', '📤 Jetzt Teilen / Mit App öffnen')}
            </button>
            <button id="fb-btn-close-modal" style="width:100%;padding:10px;border:1px solid #cbd5e1;border-radius:12px;background:transparent;color:#475569;font-weight:700;font-size:13px;cursor:pointer;">
                ${tr('btnClose', 'Schließen')}
            </button>
        </div>
    `;

    overlay.appendChild(card);
    document.body.appendChild(overlay);

    document.getElementById('fb-btn-close-modal').onclick = () => overlay.remove();
    document.getElementById('fb-btn-share-now').onclick = async () => {
        try {
            const capShare = window.Capacitor?.Plugins?.Share;
            if (capShare && typeof capShare.share === 'function' && savedUri) {
                await capShare.share({ title: fileName, url: savedUri, dialogTitle: fileName });
                overlay.remove();
                return;
            }
            if (navigator.share) {
                const file = new File([blob], fileName, { type: mimeType });
                if (!navigator.canShare || navigator.canShare({ files: [file] })) {
                    await navigator.share({ title: fileName, files: [file] });
                    overlay.remove();
                    return;
                }
            }
            const base64Data = await blobToBase64(blob);
            const dataUrl = `data:${mimeType};base64,${base64Data}`;
            const a = document.createElement('a');
            a.href = dataUrl;
            a.download = fileName;
            a.target = '_blank';
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            overlay.remove();
        } catch (err) {
            if (err?.name !== 'AbortError') {
                alert(tr('androidOpenNotice', 'Hinweis beim Öffnen: ') + (err?.message || err));
            }
        }
    };
};

if (typeof window !== 'undefined') {
    window.finbundleSaveOrShare = async (blobOrData, fileName, mimeType = 'application/pdf') => {
        const blob = blobOrData instanceof Blob ? blobOrData : new Blob([blobOrData], { type: mimeType });
        let savedUri = null;

        if (Env.isCapacitor() || Env.isAndroid()) {
            try {
                let Filesystem = window.Capacitor?.Plugins?.Filesystem;
                if (!Filesystem) {
                    try {
                        const mod = await import('@capacitor/filesystem');
                        Filesystem = mod.Filesystem;
                    } catch (e) {}
                }

                if (Filesystem && typeof Filesystem.writeFile === 'function') {
                    const base64Data = await blobToBase64(blob);
                    try {
                        const res = await Filesystem.writeFile({
                            path: fileName,
                            data: base64Data,
                            directory: 'DOCUMENTS'
                        });
                        savedUri = res?.uri || null;
                    } catch (docErr) {
                        const resCache = await Filesystem.writeFile({
                            path: fileName,
                            data: base64Data,
                            directory: 'CACHE'
                        });
                        savedUri = resCache?.uri || null;
                    }

                    let Share = window.Capacitor?.Plugins?.Share;
                    if (!Share) {
                        try {
                            const sMod = await import('@capacitor/share');
                            Share = sMod.Share;
                        } catch (e) {}
                    }
                    if (Share && typeof Share.share === 'function' && savedUri) {
                        await Share.share({ title: fileName, url: savedUri, dialogTitle: fileName });
                        return true;
                    }
                }
            } catch (capErr) {
                console.warn('[FinBundle Android Export] Capacitor Plugin Fehler:', capErr);
            }
        }

        if (Env.isAndroid()) {
            try {
                if (navigator.share && navigator.canShare) {
                    const file = new File([blob], fileName, { type: mimeType });
                    if (navigator.canShare({ files: [file] })) {
                        await navigator.share({ title: fileName, files: [file] });
                        return true;
                    }
                }
            } catch (shareErr) {
                if (shareErr && shareErr.name === 'AbortError') return false;
                console.warn('[FinBundle Android] Direktes Share blockiert, öffne Touch-Dialog:', shareErr);
            }

            showAndroidExportModal(blob, fileName, mimeType, savedUri);
            return true;
        }

        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 5000);
        return true;
    };
}

module.exports = {
  Env,
  blobToBase64
};
