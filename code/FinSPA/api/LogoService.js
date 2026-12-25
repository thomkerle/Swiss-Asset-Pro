/**
 * @file LogoService.js
 * @description FinBundle Pro Offline-First Firmen- & Banklogo-Engine (RC8):
 * - Sucht Logos automatisch über Elbstream Logo API (ISIN/Ticker/Krypto, ohne Key),
 *   EODHD (falls Key vorhanden), Logo.dev (optionaler Publishable-Key) sowie Domain-Fallback für Banken/Broker.
 * - Skaliert geladene oder hochgeladene Logos lokal per <canvas> auf 64×64 px PNG Data-URLs (~2-4 KB)
 *   für 100% Offline-Fähigkeit (Web, Electron, Android APK) und direkte pdfmake-Kompatibilität.
 * - Speichert Logos zentral & dedupliziert in data.logoCache[ISIN || TICKER || NODE_ID].
 */

const KNOWN_INSTITUTE_DOMAINS = [
  { match: /\bubs\b/i, domain: 'ubs.com' },
  { match: /migros\s*bank/i, domain: 'migrosbank.ch' },
  { match: /postfinance/i, domain: 'postfinance.ch' },
  { match: /raiffeisen/i, domain: 'raiffeisen.ch' },
  { match: /z[uü]rcher\s*kantonal|\bzkb\b/i, domain: 'zkb.ch' },
  { match: /berner\s*kantonal|\bbekb\b/i, domain: 'bekb.ch' },
  { match: /basler\s*kantonal|\bbkb\b/i, domain: 'bkb.ch' },
  { match: /luzerner\s*kantonal|\blukb\b/i, domain: 'lukb.ch' },
  { match: /st\.?\s*galler\s*kantonal|\bsgkb\b/i, domain: 'sgkb.ch' },
  { match: /aargauische\s*kantonal|\bakb\b/i, domain: 'akb.ch' },
  { match: /degiro/i, domain: 'degiro.ch' },
  { match: /interactive\s*brokers|\bibkr\b/i, domain: 'interactivebrokers.com' },
  { match: /swissquote/i, domain: 'swissquote.ch' },
  { match: /saxo/i, domain: 'home.saxo' },
  { match: /\bviac\b/i, domain: 'viac.ch' },
  { match: /frankly/i, domain: 'frankly.ch' },
  { match: /finpension/i, domain: 'finpension.ch' },
  { match: /true\s*wealth/i, domain: 'truewealth.ch' },
  { match: /\bneon\b/i, domain: 'neon-free.ch' },
  { match: /\byuh\b/i, domain: 'yuh.com' },
  { match: /revolut/i, domain: 'revolut.com' },
  { match: /\bwise\b/i, domain: 'wise.com' },
  { match: /cembra/i, domain: 'cembra.ch' },
  { match: /viseca/i, domain: 'viseca.ch' },
  { match: /swisscard/i, domain: 'swisscard.ch' },
  { match: /julius\s*b[aä]r/i, domain: 'juliusbaer.com' },
  { match: /vontobel/i, domain: 'vontobel.com' },
  { match: /pictet/i, domain: 'pictet.com' },
  { match: /lombard\s*odier/i, domain: 'lombardodier.com' },
  { match: /helvetia/i, domain: 'helvetia.ch' },
  { match: /swiss\s*life/i, domain: 'swisslife.ch' },
  { match: /\baxa\b/i, domain: 'axa.ch' },
  { match: /allianz/i, domain: 'allianz.com' },
  { match: /baloise|basler/i, domain: 'baloise.ch' },
  { match: /trade\s*republic/i, domain: 'traderepublic.com' },
  { match: /scalable/i, domain: 'scalable.capital' },
  { match: /comdirect/i, domain: 'comdirect.de' },
  { match: /\bing\b/i, domain: 'ing.de' },
  { match: /\bdkb\b/i, domain: 'dkb.de' },
  { match: /coinbase/i, domain: 'coinbase.com' },
  { match: /kraken/i, domain: 'kraken.com' },
  { match: /binance/i, domain: 'binance.com' },
  { match: /ledger/i, domain: 'ledger.com' }
];

const cleanIsin = (val) => {
  const s = String(val || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  return /^[A-Z]{2}[A-Z0-9]{10}$/.test(s) ? s : '';
};

const cleanTickerFull = (val) => String(val || '').trim().toUpperCase();

const cleanTickerBase = (val) => {
  const full = cleanTickerFull(val);
  if (!full) return '';
  if (full.includes('-USD.CC')) return full.replace('-USD.CC', '');
  if (full.includes('-EUR.CC')) return full.replace('-EUR.CC', '');
  if (full.includes('-CHF.CC')) return full.replace('-CHF.CC', '');
  const dotIdx = full.indexOf('.');
  return dotIdx > 0 ? full.substring(0, dotIdx) : full;
};

const parseExchangeFromTicker = (val) => {
  const full = cleanTickerFull(val);
  const dotIdx = full.lastIndexOf('.');
  if (dotIdx > 0 && dotIdx < full.length - 1) {
    return {
      symbol: full.substring(0, dotIdx),
      exchange: full.substring(dotIdx + 1)
    };
  }
  return { symbol: full, exchange: '' };
};

const inferDomainFromName = (nameOrQuery) => {
  const raw = String(nameOrQuery || '').trim();
  if (!raw) return '';
  // Direkt eingegebene Domain (z.B. "nestle.com" oder "https://www.ubs.com")
  const domainClean = raw.replace(/^https?:\/\//i, '').replace(/^www\./i, '').split('/')[0].trim().toLowerCase();
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(domainClean) && !/\.(us|sw|de|pa|as|l|to|cc|hk|f|mi|mc|co|st|ol|he|vi|br|vx)$/i.test(domainClean)) {
    return domainClean;
  }
  for (const item of KNOWN_INSTITUTE_DOMAINS) {
    if (item.match.test(raw)) return item.domain;
  }
  return '';
};

/**
 * Liefert den bevorzugten Cache-Key (ISIN > Ticker > Node-ID)
 */
const getPrimaryLogoKey = (node) => {
  if (!node) return '';
  if (node.logoKey && String(node.logoKey).trim()) return String(node.logoKey).trim().toUpperCase();
  const isin = cleanIsin(node.isin);
  if (isin) return isin;
  const fullTk = cleanTickerFull(node.ticker);
  if (fullTk) return fullTk;
  if (node.id) return `NODE_${node.id}`;
  return '';
};

/**
 * Löst das Logo eines Assets/Instituts aus direktem Override oder zentralem data.logoCache auf
 */
const resolveLogoFromCache = (node, logoCache) => {
  if (!node) return null;
  if (node.logoDataUrl && typeof node.logoDataUrl === 'string' && node.logoDataUrl.startsWith('data:image/')) {
    return { src: node.logoDataUrl, key: node.logoKey || getPrimaryLogoKey(node), source: 'node' };
  }
  if (!logoCache || typeof logoCache !== 'object') return null;

  const candidates = [];
  if (node.logoKey) candidates.push(String(node.logoKey).trim().toUpperCase());
  const isin = cleanIsin(node.isin);
  if (isin) candidates.push(isin);
  const fullTk = cleanTickerFull(node.ticker);
  if (fullTk) candidates.push(fullTk);
  const baseTk = cleanTickerBase(node.ticker);
  if (baseTk && baseTk !== fullTk) candidates.push(baseTk);
  if (node.id) candidates.push(`NODE_${node.id}`);

  for (const k of candidates) {
    const val = logoCache[k];
    if (val && typeof val === 'string' && (val.startsWith('data:image/') || val.startsWith('http'))) {
      return { src: val, key: k, source: 'cache' };
    }
  }
  return null;
};

/**
 * Skaliert ein HTMLImageElement / ImageBitmap proportional in ein 64x64 transparentes PNG Data-URL
 */
const drawImageToDataUrl = (img, targetSize = 64) => {
  if (typeof document === 'undefined') return null;
  const w = img.naturalWidth || img.width || 0;
  const h = img.naturalHeight || img.height || 0;
  if (w < 8 || h < 8) return null;

  const canvas = document.createElement('canvas');
  canvas.width = targetSize;
  canvas.height = targetSize;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.clearRect(0, 0, targetSize, targetSize);
  const pad = 2;
  const maxDim = targetSize - pad * 2;
  const scale = Math.min(maxDim / w, maxDim / h);
  const drawW = Math.round(w * scale);
  const drawH = Math.round(h * scale);
  const dx = Math.round((targetSize - drawW) / 2);
  const dy = Math.round((targetSize - drawH) / 2);

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, dx, dy, drawW, drawH);

  // Prüfen, ob das Bild nicht komplett leer/transparent ist
  try {
    const pixels = ctx.getImageData(0, 0, targetSize, targetSize).data;
    let nonEmpty = 0;
    for (let i = 3; i < pixels.length; i += 16) {
      if (pixels[i] > 15) { nonEmpty++; break; }
    }
    if (nonEmpty === 0) return null;
  } catch (e) {
    // Tainted canvas
    return null;
  }

  return canvas.toDataURL('image/png');
};

const blobToResizedPngDataUrl = (blob, targetSize = 64) => new Promise((resolve) => {
  if (!blob || blob.size < 80) { resolve(null); return; }
  const objUrl = URL.createObjectURL(blob);
  const img = new Image();
  img.onload = () => {
    try {
      const dataUrl = drawImageToDataUrl(img, targetSize);
      URL.revokeObjectURL(objUrl);
      resolve(dataUrl);
    } catch (e) {
      URL.revokeObjectURL(objUrl);
      resolve(null);
    }
  };
  img.onerror = () => {
    URL.revokeObjectURL(objUrl);
    resolve(null);
  };
  img.src = objUrl;
});

const fetchUrlAsPngDataUrl = async (url, targetSize = 64, timeoutMs = 4500) => {
  if (!url) return null;
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    const resp = await fetch(url, { mode: 'cors', signal: controller ? controller.signal : undefined });
    if (timer) clearTimeout(timer);
    if (!resp.ok) return null;
    const cType = String(resp.headers.get('content-type') || '').toLowerCase();
    if (cType && !cType.includes('image') && !cType.includes('svg') && !cType.includes('octet-stream')) {
      return null;
    }
    const blob = await resp.blob();
    return await blobToResizedPngDataUrl(blob, targetSize);
  } catch (e) {
    if (timer) clearTimeout(timer);
    // Zweiter Versuch über <img crossOrigin="anonymous"> (falls fetch-Header strenger sind)
    return await new Promise((resolve) => {
      if (typeof Image === 'undefined') { resolve(null); return; }
      const img = new Image();
      img.crossOrigin = 'anonymous';
      const imgTimer = setTimeout(() => resolve(null), timeoutMs);
      img.onload = () => {
        clearTimeout(imgTimer);
        resolve(drawImageToDataUrl(img, targetSize));
      };
      img.onerror = () => {
        clearTimeout(imgTimer);
        resolve(null);
      };
      img.src = url;
    });
  }
};

/**
 * Lokale Datei (Upload PNG/JPG/SVG/WebP) in kompaktes 64x64 PNG Data-URL umwandeln
 */
const fileToLogoDataUrl = async (file, targetSize = 64) => {
  if (!file) return null;
  return await blobToResizedPngDataUrl(file, targetSize);
};

/**
 * Online-Suche über mehrere Quellen (Elbstream -> Logo.dev -> EODHD -> Domain/Favicon)
 */
const fetchLogoDataUrl = async ({ node = {}, finKeys = {}, customQuery = '', targetSize = 64 }) => {
  const qRaw = String(customQuery || '').trim();
  const isin = cleanIsin(qRaw) || cleanIsin(node.isin);
  const fullTicker = cleanTickerFull(node.ticker) || (!isin && /^[A-Z0-9.-]{1,12}$/i.test(qRaw) && !qRaw.includes(' ') ? qRaw.toUpperCase() : '');
  const baseTicker = cleanTickerBase(fullTicker);
  const { symbol: exSym, exchange } = parseExchangeFromTicker(fullTicker);
  const isCrypto = node.assetClass === 'crypto' || fullTicker.endsWith('.CC');
  const isBank = node.type === 'bank';
  const domain = inferDomainFromName(qRaw) || inferDomainFromName(node.logoDomain) || inferDomainFromName(node.name);
  const logoDevToken = String(finKeys?.logodev || '').trim();
  const eodhdKey = String(finKeys?.eodhd || '').trim();

  const candidates = [];

  // 1. Elbstream Logo API (kostenlos, ohne Key, riesige ISIN/Ticker/ETF/Crypto-Abdeckung)
  if (!isBank) {
    if (isin) {
      candidates.push({ provider: 'Elbstream (ISIN)', url: `https://api.elbstream.com/logos/isin/${encodeURIComponent(isin)}?format=png&size=128` });
    }
    if (isCrypto && baseTicker) {
      candidates.push({ provider: 'Elbstream (Crypto)', url: `https://api.elbstream.com/logos/crypto/${encodeURIComponent(baseTicker.toLowerCase())}?format=png&size=128` });
    }
    if (baseTicker && !isCrypto) {
      candidates.push({ provider: 'Elbstream (Symbol)', url: `https://api.elbstream.com/logos/symbol/${encodeURIComponent(baseTicker)}?format=png&size=128` });
    }
    if (fullTicker && fullTicker !== baseTicker && !isCrypto) {
      candidates.push({ provider: 'Elbstream (Ticker)', url: `https://api.elbstream.com/logos/symbol/${encodeURIComponent(fullTicker)}?format=png&size=128` });
    }
  }

  // 2. Logo.dev (falls Publishable Token konfiguriert — top für Aktien & Bank-Domains)
  if (logoDevToken) {
    if (domain) {
      candidates.push({ provider: 'Logo.dev (Domain)', url: `https://img.logo.dev/${encodeURIComponent(domain)}?token=${encodeURIComponent(logoDevToken)}&size=128&format=png` });
    }
    if (isin) {
      candidates.push({ provider: 'Logo.dev (ISIN)', url: `https://img.logo.dev/isin/${encodeURIComponent(isin)}?token=${encodeURIComponent(logoDevToken)}&size=128&format=png` });
    }
    if (baseTicker) {
      const endpoint = isCrypto ? 'crypto' : 'ticker';
      candidates.push({ provider: 'Logo.dev (Ticker)', url: `https://img.logo.dev/${endpoint}/${encodeURIComponent(baseTicker)}?token=${encodeURIComponent(logoDevToken)}&size=128&format=png` });
    }
  }

  // 3. EODHD (direkter Logo-Pfad für Börsen-Ticker)
  if (!isBank && exchange && exSym) {
    candidates.push({ provider: 'EODHD', url: `https://eodhd.com/img/logos/${encodeURIComponent(exchange)}/${encodeURIComponent(exSym)}.png` });
  }

  // 4. Domain-Fallback (ideal für Schweizer Banken, Broker & manuell eingegebene Domains)
  if (domain) {
    candidates.push({ provider: 'Brand Favicon', url: `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128` });
    candidates.push({ provider: 'IconHorse', url: `https://icon.horse/icon/${encodeURIComponent(domain)}` });
  }

  // Sequenziell testen bis das erste saubere Bild gefunden ist
  for (const cand of candidates) {
    const dataUrl = await fetchUrlAsPngDataUrl(cand.url, targetSize);
    if (dataUrl) {
      return {
        dataUrl,
        provider: cand.provider,
        key: getPrimaryLogoKey(node) || isin || fullTicker || domain.toUpperCase()
      };
    }
  }

  // 5. EODHD Fundamentals LogoURL-Fallback (nur falls vorher nichts gefunden und EODHD-Key da)
  if (!isBank && eodhdKey && fullTicker) {
    try {
      const fRes = await fetch(`https://eodhd.com/api/fundamentals/${encodeURIComponent(fullTicker)}?api_token=${encodeURIComponent(eodhdKey)}&fmt=json&filter=General`);
      if (fRes.ok) {
        const fJson = await fRes.json();
        const relLogo = fJson?.General?.LogoURL || fJson?.LogoURL;
        if (relLogo) {
          const absUrl = relLogo.startsWith('http') ? relLogo : `https://eodhd.com${relLogo}`;
          const dataUrl = await fetchUrlAsPngDataUrl(absUrl, targetSize);
          if (dataUrl) {
            return {
              dataUrl,
              provider: 'EODHD Fundamentals',
              key: getPrimaryLogoKey(node) || isin || fullTicker
            };
          }
        }
      }
    } catch (e) {}
  }

  return null;
};

/**
 * Batch-Abruf für mehrere Assets / Banken mit Deduplizierung & Fortschritts-Callback
 */
const batchFetchLogos = async ({ nodes = [], existingCache = {}, finKeys = {}, force = false, onProgress = null }) => {
  const updatedCache = { ...(existingCache || {}) };
  const processedKeys = new Set();
  let foundCount = 0;
  let skippedCount = 0;
  let failedCount = 0;

  const eligible = (nodes || []).filter(n => n && (n.type === 'bank' || n.isin || n.ticker || n.logoDomain));
  for (let i = 0; i < eligible.length; i++) {
    const node = eligible[i];
    const key = getPrimaryLogoKey(node);
    if (!key) { skippedCount++; continue; }

    if (!force && (resolveLogoFromCache(node, updatedCache) || processedKeys.has(key))) {
      skippedCount++;
      continue;
    }
    processedKeys.add(key);
    if (typeof onProgress === 'function') {
      onProgress({ current: i + 1, total: eligible.length, name: node.name || key });
    }

    const res = await fetchLogoDataUrl({ node, finKeys });
    if (res && res.dataUrl) {
      updatedCache[key] = res.dataUrl;
      const isin = cleanIsin(node.isin);
      const tk = cleanTickerFull(node.ticker);
      if (isin && isin !== key) updatedCache[isin] = res.dataUrl;
      if (tk && tk !== key && !updatedCache[tk]) updatedCache[tk] = res.dataUrl;
      foundCount++;
    } else {
      failedCount++;
    }
    await new Promise(r => setTimeout(r, 150));
  }

  return { updatedCache, foundCount, skippedCount, failedCount };
};

const LogoService = {
  cleanIsin,
  cleanTickerFull,
  cleanTickerBase,
  inferDomainFromName,
  getPrimaryLogoKey,
  resolveLogoFromCache,
  fileToLogoDataUrl,
  fetchLogoDataUrl,
  batchFetchLogos
};

if (typeof window !== 'undefined') {
  window.LogoService = LogoService;
}
module.exports = LogoService;
