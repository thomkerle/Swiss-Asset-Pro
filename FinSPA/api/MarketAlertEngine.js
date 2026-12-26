/**
 * @file MarketAlertEngine.js
 * @description Kursabruf via EODHD & Alert-Prüfung für FinBundle Pro.
 */

class MarketAlertEngine {
  constructor(data, updateTreeData, showToast) {
    this.data = data;
    this.updateTreeData = updateTreeData;
    this.showToast = showToast;
  }

  getEodhdApiKey() {
    return this.data.settings?.finApiKeys?.eodhd || '';
  }

  // Holt den aktuellen Schlusskurs für einen Ticker mit 4-Stunden-Cache
  async fetchQuote(ticker) {
    const eodKey = this.getEodhdApiKey();
    if (!eodKey) return null;

    const cacheKey = `finbundle_quote_${ticker}`;
    const cached = typeof localStorage !== 'undefined' ? localStorage.getItem(cacheKey) : null;
    if (cached) {
      try {
        const { price, timestamp } = JSON.parse(cached);
        // Cache gültig für 4 Stunden
        if (Date.now() - timestamp < 4 * 60 * 60 * 1000) {
          return price;
        }
      } catch (e) {}
    }

    const cleanTicker = encodeURIComponent(String(ticker).trim());
    try {
      const url = `https://eodhd.com/api/real-time/${cleanTicker}?api_token=${eodKey}&fmt=json`;
      const res = await fetch(url);
      if (res.ok) {
        const json = await res.json();
        const price = Number(json.close || json.previousClose || json.price || 0);
        if (price > 0) {
          if (typeof localStorage !== 'undefined') {
            localStorage.setItem(cacheKey, JSON.stringify({ price, timestamp: Date.now() }));
          }
          return price;
        }
      }
    } catch (err) {
      console.warn(`Realtime-Kursabruf für ${ticker} fehlgeschlagen, versuche EOD-Fallback:`, err);
    }

    // EOD Fallback (wichtig an Wochenenden & Feiertagen)
    try {
      const eodUrl = `https://eodhd.com/api/eod/${cleanTicker}?api_token=${eodKey}&fmt=json&limit=1&order=d`;
      const resEod = await fetch(eodUrl);
      if (resEod.ok) {
        const jsonEod = await resEod.json();
        const item = Array.isArray(jsonEod) ? jsonEod[0] : jsonEod;
        const price = Number(item?.close || item?.adjusted_close || 0);
        if (price > 0) {
          if (typeof localStorage !== 'undefined') {
            localStorage.setItem(cacheKey, JSON.stringify({ price, timestamp: Date.now() }));
          }
          return price;
        }
      }
    } catch (errEod) {
      console.warn(`EOD-Kursabruf für ${ticker} fehlgeschlagen:`, errEod);
    }
    return null;
  }

  // Prüft alle registrierten Alerts gegen die Live-Kurse
  async checkAllAlerts() {
    const alerts = this.data.alerts || [];
    if (alerts.length === 0) return;

    let updatedAlerts = [...alerts];
    let triggeredCount = 0;

    for (let i = 0; i < updatedAlerts.length; i++) {
      const alert = updatedAlerts[i];
      if (alert.triggered) continue; // Bereits ausgelöst

      const currentPrice = await this.fetchQuote(alert.ticker);
      if (!currentPrice) continue;

      let shouldTrigger = false;
      if (alert.condition === 'ABOVE' && currentPrice >= alert.targetPrice) {
        shouldTrigger = true;
      } else if (alert.condition === 'BELOW' && currentPrice <= alert.targetPrice) {
        shouldTrigger = true;
      }

      if (shouldTrigger) {
        updatedAlerts[i] = {
          ...alert,
          triggered: true,
          triggeredAt: new Date().toISOString(),
          triggeredPrice: currentPrice
        };
        triggeredCount++;

        if (this.showToast) {
          this.showToast(
            `Börsen-Alert: ${alert.ticker} hat ${alert.targetPrice} erreicht (Aktuell: ${currentPrice})!`,
            'warning'
          );
        }
      }
    }

    if (triggeredCount > 0) {
      this.updateTreeData({ alerts: updatedAlerts });
    }
  }
}

module.exports = MarketAlertEngine;