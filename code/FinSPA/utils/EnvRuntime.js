/**
 * @file EnvRuntime.js
 * @description Laufzeit-Erkennung (Web, Electron, WebView2, Android/Capacitor)
 * sowie plattformübergreifende Datei-Export- & Share-Bridge (window.finbundleSaveOrShare).
 */

// --- HYBRID ENVIRONMENT & MULTI-OS RUNTIME DETECTION (RC16 OS-Switcher) ---
const VALID_OS_OVERRIDES = new Set(['android', 'windows', 'macos', 'linux', 'web']);

const getUrlOsOverride = () => {
    if (typeof window === 'undefined') return null;
    try {
        const params = new URLSearchParams(window.location.search);
        const rawOs = String(params.get('os') || '').trim().toLowerCase();
        if (VALID_OS_OVERRIDES.has(rawOs)) return rawOs;
        if (rawOs === 'mac' || rawOs === 'darwin') return 'macos';
        if (rawOs === 'win' || rawOs === 'win32') return 'windows';
        if (params.get('android') === 'true') return 'android';
    } catch (e) {}
    return null;
};

const Env = {
    getUrlOsOverride,
    isCapacitor: () => typeof window !== 'undefined' && Boolean(window.Capacitor && (window.Capacitor.isNativePlatform?.() || window.Capacitor.Plugins)),
    isAndroid: () => {
        if (typeof window === 'undefined') return false;
        const ov = getUrlOsOverride();
        if (ov) return ov === 'android';
        const ua = navigator.userAgent || navigator.vendor || window.opera || '';
        const capAndroid = window.Capacitor && typeof window.Capacitor.getPlatform === 'function' && window.Capacitor.getPlatform() === 'android';
        return /android/i.test(ua) || Boolean(capAndroid);
    },
    isIOS: () => {
        if (typeof navigator === 'undefined') return false;
        const ua = String(navigator.userAgent || '');
        return /iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && Number(navigator.maxTouchPoints || 0) > 1);
    },
    isWebView: () => typeof window !== 'undefined' && Boolean(window.chrome && window.chrome.webview),
    isElectron: () => typeof window !== 'undefined' && Boolean(window.finspaHostAPI || (window.navigator && window.navigator.userAgent.includes('Electron'))),
    isMac: () => {
        const ov = getUrlOsOverride();
        if (ov) return ov === 'macos';
        if (typeof navigator === 'undefined') return false;
        const p = String(navigator.userAgentData?.platform || navigator.platform || navigator.userAgent || '');
        return /mac|darwin/i.test(p) && !/iphone|ipad|ipod/i.test(p);
    },
    isWindows: () => {
        const ov = getUrlOsOverride();
        if (ov) return ov === 'windows';
        if (typeof navigator === 'undefined') return false;
        const p = String(navigator.userAgentData?.platform || navigator.platform || navigator.userAgent || '');
        return /win/i.test(p);
    },
    isLinux: () => {
        const ov = getUrlOsOverride();
        if (ov) return ov === 'linux';
        if (typeof navigator === 'undefined') return false;
        const p = String(navigator.userAgentData?.platform || navigator.platform || navigator.userAgent || '');
        const ua = String(navigator.userAgent || '');
        return (/linux|x11/i.test(p) || /linux/i.test(ua)) && !/android/i.test(ua);
    },
    isWeb: () => {
        const ov = getUrlOsOverride();
        if (ov === 'web') return true;
        return typeof window !== 'undefined' && !window.Capacitor?.isNativePlatform?.() && !(window.chrome && window.chrome.webview) && !Boolean(window.finspaHostAPI || (window.navigator && window.navigator.userAgent.includes('Electron')));
    },
    isTouchDevice: () => {
        if (typeof window === 'undefined') return false;
        if (Env.isAndroid() || Env.isIOS()) return true;
        try {
            return ('ontouchstart' in window) || Number(navigator.maxTouchPoints || 0) > 0 || Boolean(window.matchMedia?.('(pointer: coarse)')?.matches);
        } catch (e) { return false; }
    },
    getOS: () => {
        const ov = getUrlOsOverride();
        if (ov) return ov;
        if (Env.isAndroid()) return 'android';
        if (Env.isMac()) return 'macos';
        if (Env.isWindows()) return 'windows';
        if (Env.isLinux()) return 'linux';
        return 'web';
    },
    getFormFactor: () => {
        if (typeof window === 'undefined') return 'desktop';
        const w = Number(window.innerWidth || 1280);
        if (Env.isAndroid() || Env.isIOS()) {
            return w >= 720 ? 'tablet' : 'phone';
        }
        if (w < 768) return 'phone';
        if (w < 1024 && Env.isTouchDevice()) return 'tablet';
        return 'desktop';
    },
    getPlatformInfo: () => ({
        os: Env.getOS(),
        formFactor: Env.getFormFactor(),
        isTouch: Env.isTouchDevice(),
        isAndroid: Env.isAndroid(),
        isMac: Env.isMac(),
        isWindows: Env.isWindows(),
        isLinux: Env.isLinux(),
        isElectron: Env.isElectron(),
        isWebView: Env.isWebView(),
        isCapacitor: Env.isCapacitor(),
        isWeb: Env.isWeb(),
        urlOverride: getUrlOsOverride()
    })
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
    let dictMap = null;
    try {
        if (typeof window !== 'undefined' && window.__FinSPAModules) {
            const k = Object.keys(window.__FinSPAModules).find(x => x === 'internationalisation/Translations.jsx' || x.endsWith('/Translations.jsx'));
            if (k && typeof window.require === 'function') dictMap = window.require(k);
            else if (k) dictMap = window.__FinSPAModules[k]?.exports;
        }
    } catch (e) {}
    if (!dictMap) {
        try { dictMap = require('../internationalisation/Translations.jsx'); } catch (e) {}
    }
    const tr = (k, fb) => dictMap?.[curLang]?.[k] || dictMap?.['de']?.[k] || fb;
    const escHtml = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    card.innerHTML = `
        <div style="width:52px;height:52px;border-radius:14px;background:#dbeafe;color:#2563eb;display:flex;align-items:center;justify-content:center;margin:0 auto 14px auto;font-size:24px;font-weight:bold;">📄</div>
        <h3 style="margin:0 0 6px 0;font-size:18px;font-weight:800;color:#0f172a;">${escHtml(tr('androidFileReady', 'Datei bereit!'))}</h3>
        <p style="margin:0 0 16px 0;font-size:12px;color:#64748b;word-break:break-all;font-family:monospace;background:#f1f5f9;padding:8px;border-radius:8px;">${escHtml(fileName)}</p>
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
