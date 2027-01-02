# FinBundle PRO — USA Edition: Plugin Suite & Test Dataset (v1.0.0 · 2027-Ready)

Dedicated **United States (US) Personal Finance, Retirement & IRS Tax Plugin Suite** for **FinBundle PRO v1.0.0**, bundled with a comprehensive, ready-to-open **US Demo Dataset** (`USD`, `en-US`, all 6 US plugins pre-installed).

---

## Built-In US 2027 Retirement & Tax Rules (`pack_us.js`)

- **IRS 2027 Retirement Contribution Limits:**
  - **401(k) / 403(b):** `$25,500` (Under 50) · `$33,500` (Age 50+ Catch-Up) · **`$36,750`** (Age 60–63 SECURE 2.0 Super Catch-Up)
  - **Traditional & Roth IRA:** `$7,500` (Under 50) · `$8,600` (Age 50+ Catch-Up)
  - **HSA (Triple Tax-Advantaged):** `$4,400` Self-Only / `$8,750` Family
- **Social Security Claiming Optimizer:** Early claiming at **Age 62 (`70%` PIA)** vs. **Full Retirement Age 67 (`100%` PIA)** vs. **Delayed Credits at Age 70 (`124%` PIA)** with exact cumulative break-even curves.
- **IRS Form 8949 / 1099-B & 30-Day Wash-Sale Rule:** Separates **Short-Term (`≤ 365 days`, ordinary tax rates)** vs. **Long-Term (`> 1 year`, `0% / 15% / 20%` + `3.8%` NIIT + State Tax)**, flags exact LTCG countdown days, tracks `$3,000` ordinary-income loss offset, and detects **30-day Wash-Sale traps**.
- **SECURE 2.0 RMDs & Roth Conversion Ladder:** Uniform Lifetime Table projections starting at **Age 73 / Age 75** comparing baseline Pre-Tax RMDs against a strategic Roth Conversion Ladder.

---

## Included Files

### 1. Ready-to-Open US Test Dataset
- **`testdaten/FinBundle_Demo_USA_2027.json`** — Complete US household (`Alex Mercer`, `US / USD / pro_investor`) across **4 institutions** (*Chase Bank & Mortgage, Fidelity Investments, Ally Bank, Coinbase*), **18 active assets + 1 Watchlist (`TSLA`)**, **Total Net Worth `$811,617.00`**:
  - **Tax-Advantaged Retirement (`$304,340.00`):** Fidelity 401(k) FXAIX (`$186,625`), Roth IRA VTI (`$59,900`), Traditional Rollover IRA (`$42,800`), HSA (`$15,015`).
  - **Taxable Brokerage & Crypto (`$246,710.00`):** `VOO`, `SCHD`, `AAPL`, `O` (Monthly REIT), `BTC-USD` (Long-Term), **`MSFT` (Short-Term `< 365d` LTCG countdown test)**, **`INTC` (`-$3,850` clean Tax-Loss Harvesting test)**, and **`NKE` (`-$640` bought Dec 18, 2026 → triggers 30-day Wash-Sale alert!)**.
  - **Real Estate & Banking:** Austin, TX Home (`$620,000`), Chase 30-Yr Fixed Mortgage (`-$418,000`, `67.4%` LTV), Chase Checking & Sapphire Reserve (`15.3%` FICO utilization), Ally HYSA (`$38,500`) & EUR Travel Reserve (`€4,000`).
  - **50/30/20 Budget, Recurring Rules, Life Scenarios & all 6 US Plugins pre-installed!**

### 2. US Plugin Bundle & Individual Plugins (`plugins_us/`)
- **`plugins_us/FinBundle_Pro_USA_Plugin_Bundle_v1.0.0.json`** — 1-click import of **all 6 US plugins** (`FINBUNDLE_PLUGIN_BUNDLE`).
- **`plugins_us/individual/*.finplugin.json`**:
  1. **`01_US_Retirement_401k_Roth_HSA_SocialSecurity_2027`** — 2027 IRS limits (incl. Super Catch-Up 60–63), employer match, 4-bucket capital projection & Social Security 62/67/70 break-even.
  2. **`02_US_Tax_Form8949_LTCG_WashSale_Radar`** — Live STCG vs. LTCG holding-period tracker, LTCG countdown, Federal/NIIT/State tax calculator, `$3,000` TLH offset & 30-day Wash-Sale radar.
  3. **`03_US_Roth_Conversion_Ladder_SECURE2_RMD`** — 3 Tax Buckets donut (Tax-Deferred / Tax-Free / Taxable), Roth Conversion Ladder simulator & SECURE 2.0 RMD projection (Age 73/75).
  4. **`04_US_FIRE_4PctRule_ACA_Medicare_Bridge`** — Lifecycle FIRE plan to Age 95 with Pre-65 ACA Healthcare bridge, Medicare 65 & Social Security 67 relief.
  5. **`05_US_30Yr_Mortgage_ExtraPrincipal_Refinance`** — 30-Yr Fixed Mortgage amortization, PMI 80% LTV check, extra principal savings & refinance closing-cost break-even.
  6. **`06_US_Cashflow_HYSA_FICO_FDIC_Radar`** — 50/30/20 USD budget, HYSA emergency runway, FICO `< 30%` credit card radar, 12-month dividends & `$250,000` FDIC cash coverage check.

---

## Security & Compatibility

- **ProjectSecurityGuard Status `clean`:** 0 critical findings, 0 warnings — 100% offline, zero external CDNs, Opaque-Origin sandbox hardened.
- **4 Languages (EN / DE / FR / IT), Light/Dark Mode, Android/Tablet/Desktop & 1-Click PDF Export.**
- *Disclaimer:* Educational financial planning tool only; does not constitute tax, legal, or investment advice.
