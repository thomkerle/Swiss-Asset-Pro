# Konfiguration, Länder-Systeme, Basiswährung & Profile (v1.0.0)

Der zentrale Einstellungsdialog (`SettingsModal.jsx`) öffnet sich über `Datei → Einstellungen` in der oberen Menüleiste. Alle Einstellungen werden unmittelbar im lokalen Projekt gespeichert — es gibt keine globale Cloud-Konfiguration.

![8-Länder-Engine und interaktive 2-Wege-Währungsmigration](./wiki-images/arch-multicountry-migration.svg)

## 1. Heimatland, Steuersystem & Basiswährung (`Allgemein`)

FinBundle PRO unterstützt **8 vollständige Länder-Packs** (`CH`, `DE`, `AT`, `FR`, `IT`, `ES`, `UK`, `US`):

| Land | Kürzel | Standard-Währung | Steuerjahr | Vorsorge- & Steuer-Besonderheiten |
|---|---|---|---|---|
| Schweiz | `CH` | `CHF` | 01.01.–31.12. | BVG / Säule 3a (2026: 7'258 / 36'288; 2027: 7'373 / 36'864 + Nachzahlung), Stempelsteuer (0.075%/0.15%), 35% VSt, ESTV 6M-Wächter |
| Deutschland | `DE` | `EUR` | 01.01.–31.12. | GRV / bAV / Basisrente (Rürup 2026: 30'826 / 61'652 €), 26.375% Abgeltungssteuer + Soli, Sparer-Pauschbetrag (1'000 / 2'000 €), keine Stempelsteuer |
| Österreich | `AT` | `EUR` | 01.01.–31.12. | 27.5% KESt, Zukunftsvorsorge, steuereinfache Broker-Presets |
| Frankreich | `FR` | `EUR` | 01.01.–31.12. | PER / PEA / Assurance-Vie, 30% Flat Tax (PFU), 0.3% FTT |
| Italien | `IT` | `EUR` | 01.01.–31.12. | Fondo Pensione (5'164.57 €), 26% Imposta sostitutiva, Tobin Tax |
| Spanien | `ES` | `EUR` | 01.01.–31.12. | Planes de Pensiones, 19–28% IRPF del Ahorro |
| Vereinigtes Königreich | `UK` | `GBP` | **06.04.–05.04.** | ISA (£20'000) & SIPP (£60'000), 0.5% Stamp Duty Reserve Tax |
| USA | `US` | `USD` | 01.01.–31.12. | 401(k) & IRA/Roth IRA, 30-Tage Wash-Sale-Guardrail |

### Automatischer Länderwechsel & interaktive 2-Wege-Kontenmigration (v1.0.0)
Wenn du in den Einstellungen dein Heimatland änderst (z. B. von **🇨🇭 Schweiz** auf **🇩🇪 Deutschland**):
1. **Sofortige Synchronisation:** `baseCurrency` springt automatisch auf `EUR`, `employmentStatus` wechselt auf den gültigen Standard des Ziellands (`single` statt `employed`), CH-spezifische Overrides (`pillar3aMaxLimit`) werden bereinigt und das Format-Locale passt sich direkt an (`de-DE` → `1.234,56 €`).
2. **Interaktive Migrationskarte bei bestehenden Konten:** Befinden sich bereits Konten in der alten Basiswährung im Projekt, bietet der Dialog zwei klare Optionen:
   * **Konten auf neue Basiswährung umstellen (1:1 — empfohlen beim Umstieg):** Setzt alle Konten der bisherigen Basiswährung direkt auf `EUR` mit `exchangeRate = 1` und `bookingExchangeRate = 1`. Danach erscheint bei keiner Erfassung mehr eine störende `CHF ⇄ EUR`-Umrechnung.
   * **Als Fremdwährung behalten (ideal für Grenzgänger / Multi-Currency):** Behält `CHF` als echte Fremdwährung bei, passt die Kurse automatisch auf `CHF → EUR` an und setzt eventuell schon vorhandene `EUR`-Konten auf `1 : 1`.
3. **Top-Leiste & Sparkline:** Beim Speichern wird ein veraltetes FX-Paar automatisch auf `AUTO` zurückgesetzt, sodass die Top-Leiste sofort passende Kurse (z. B. `USD/EUR`) anzeigt.

## 2. Datums- & Währungsformat (`FormatUtils.js`)

Im Standardmodus (`Auto`) übernimmt FinBundle PRO automatisch die landesübliche Formatierung deines gewählten `homeCountry` (z. B. `1.234,56 €` in DE/AT, `CHF 1'234.56` in CH, `$1,234.56` in US). Jedes Detail lässt sich optional manuell übersteuern:
* **Regionsstandard (Locale):** `de-DE`, `de-CH`, `de-AT`, `fr-FR`, `fr-CH`, `it-IT`, `it-CH`, `es-ES`, `en-GB`, `en-US`
* **Datumsformat:** `DD.MM.YYYY`, `YYYY-MM-DD`, `DD/MM/YYYY`, `MM/DD/YYYY`, `D. MMM YYYY`
* **Tausender-/Dezimaltrenner:** `1.234,56`, `1'234.56`, `1,234.56`, `1 234,56`
* **Währungsdarstellung & Position:** ISO-Code (`EUR`, `CHF`) oder Symbol (`€`, `Fr.`, `$`, `£`), vor oder nach dem Betrag, `0` / `2` / `dynamisch` Nachkommastellen — inkl. Live-Vorschau.

## 3. Nutzerprofil, Anlegerprofil & Modul-Overrides (`Profil`)

Über den Tab **Profil** wählst du eines der 3 Profile (`Basis`, `Smart KI`, `PRO Investor`) und kannst einzelne Module (z. B. KI-Copilot, Beleg-Scanner, Trading Agent, Asset-Logos, MarketPulse) feingranular ein- oder ausschalten. Zusätzlich hinterlegst du hier dein Anlegerprofil (Risikoprofil, Anlagehorizont, Ziel-Cash-Quote, monatliches Sparziel, Rebalancing-Toleranz).

## 4. API-Keys & KI-Modelle (`KI & API`)

* **Marktdaten-APIs:** EODHD (primär), Alpha Vantage (Fallback) und optional Logo.dev für automatische Bank-/Aktienlogos.
* **Lokale KI (Ollama):** Automatische Erkennung lokaler Modelle auf `http://localhost:11434` (z. B. `qwen3-coder:30b`, `gpt-oss:20b`, `qwen2.5vl`) für 100 % Offline-Betrieb.
* **Cloud-KI (optional):** Eigene API-Keys für Google Gemini, OpenAI und Anthropic Claude — gespeichert ausschließlich lokal, niemals über einen FinBundle-Server geroutet.

## 5. Datenschutz, PII-Sperrwörter & Speicherort (`Benutzer & Schutz`)

* **Eigene Sperrwörter (`customRedactionTerms`):** Kommagetrennte Liste zusätzlicher sensibler Begriffe (z. B. Arbeitgeber, Familiennamen, Vertragsnummern), die der PII-Scrubber vor jeder externen KI-Anfrage schwärzt.
* **Basisverzeichnis & Auto-Backup:** Direkte Verknüpfung eines lokalen Ordners mit automatischer Rotation der letzten 10 Sicherungen (wahlweise JSON oder AES-256-ZIP).
