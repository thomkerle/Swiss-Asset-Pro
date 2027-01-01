# API Integration, LiveEditor & Externe Marktdaten (v1.0.0)

FinBundle PRO kann Börsenkurse, historische Schlusskurse (EOD), Intraday-Verläufe, Dividendenhistorien, Wechselkurse und Firmenlogos automatisiert abrufen — rein optional, direkt vom Endgerät und ohne Weitergabe von Stückzahlen oder Kontoständen.

![Dual-FX Synchronisation und Live-Marktdaten](./wiki-images/mockup-fx-sync.svg)

## 1. Unterstützte Datenprovider im Überblick

| Provider | Einsatzgebiet | API-Key nötig? | Datenumfang & Besonderheiten |
|---|---|---|---|
| **EODHD** (Primär) | Aktien, ETFs, Fonds, Krypto, Indizes | Ja (Free / All-World) | Weltweite Börsen (`.SW`, `.XETRA`, `.DE`, `.US`, `.LSE`, `.PA`, `.MI`, `.VI`, `.CC`), Realtime + EOD + Intraday-Historie + Splits/Dividenden |
| **Alpha Vantage** | Sekundäres Fallback | Ja (Free Key) | Globale Quotes & US-Aktien als Reserve bei EODHD-Ausfall |
| **Frankfurter API (EZB)** | Wechselkurse (Live & Historisch) | **Nein (kostenlos)** | Stichtagsgenaue EZB-Referenzkurse (`api.frankfurter.dev` mit Fallback `api.frankfurter.app`) für alle Währungspaare |
| **Logo.dev** | Bank-, Broker- & Aktienlogos | Optional | Lädt crisp-skalierende Logos und speichert sie offline im lokalen `logoCache` des Projekts |

## 2. Ticker-Konventionen nach Land & Börsenplatz

Die korrekte Börsenendung im Feld **Ticker (API)** ist entscheidend für den Live-Abruf:

| Land / Markt | Börsen-Suffix | Beispiele |
|---|---|---|
| Schweiz (SIX) | `.SW` | `NESN.SW` (Nestlé), `NOVN.SW` (Novartis), `ALC.SW` (Alcon), `SGSN.SW` |
| Deutschland (Xetra / Frankfurt) | `.XETRA` oder `.F` | `SAP.XETRA`, `ALV.XETRA`, `VWCE.XETRA` (FTSE All-World) |
| Österreich (Wien) | `.VI` | `EBS.VI` (Erste Group), `OMV.VI` |
| Frankreich (Paris) / Italien / Spanien | `.PA` / `.MI` / `.MC` | `MC.PA` (LVMH), `ENEL.MI`, `SAN.MC` |
| Grossbritannien (London) | `.LSE` | `SHEL.LSE`, `VWRL.LSE` |
| USA (NYSE / NASDAQ) | `.US` | `O.US` (Realty Income), `MAIN.US`, `AAPL.US`, `MSFT.US` |
| Kryptowährungen | `-USD.CC` / `-EUR.CC` / `-CHF.CC` | `BTC-USD.CC`, `ETH-EUR.CC` |
| Leitindizes (MarketPulse) | `.INDX` | `GDAXI.INDX` (DAX), `SSMI.INDX` (SMI), `GSPC.INDX` (S&P 500), `NDX.INDX` |

## 3. Arbeiten mit dem API LiveEditor (`ApiLiveEditorDashboard.jsx`)

1. **Batch-Kursabgleich:** Aktualisiert alle aktiven Wertpapiere mit Ticker in einem Durchgang, erkennt Kursänderungen seit der letzten Buchung und erzeugt auf Wunsch automatische Bewertungs-Updates (`_isAutoValuation`).
2. **Intraday- & Historien-Charts:** Visualisiert Kursverläufe inklusive technischer Indikatoren (SMA, EMA, Bollinger-Bänder, RSI) direkt im Offline-UI.
3. **10-Minuten-Cache & Wochenend-Fallback:** `ActivityNotificationEngine.js` und `ApiSyncEngine.jsx` cachen Realtime-Kurse für 10 Minuten lokal und fallen an Wochenenden/Feiertagen automatisch auf den letzten gültigen EOD-Schlusskurs zurück.
4. **Offline-Resilienz:** Ist das Gerät offline (`navigator.onLine === false`), bricht kein Dialog ab — alle Reports rechnen nahtlos mit den zuletzt gespeicherten Kursen und universellen Cross-Rate-Richtwerten weiter.

## 4. Troubleshooting: API & Marktdaten

* **HTTP 402 / Limit erreicht (EODHD):** Im kostenlosen EODHD-Tarif ist das tägliche Request-Kontingent begrenzt. Stelle unter *Einstellungen → API* deinen Tarif (`eodhdPlan`) korrekt ein und nutze den integrierten 10-Minuten-Cache.
* **Ticker liefert keinen Kurs:** Prüfe das Börsen-Suffix (z. B. `SAP.XETRA` statt nur `SAP`) und teste den Ticker direkt im **API LiveEditor**.
* **Fremdwährungs-Devisenkurs fehlt offline:** Trage den Stichtagskurs manuell im Buchungsdialog ein oder nutze den 1-Klick-Button `↻`, sobald wieder Internet besteht.
