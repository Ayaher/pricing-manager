# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Primary users:** BBEX founder(s) and partners managing their own Brazilian CNPJ finances (internal operational tool only; not a multi-tenant public SaaS).
- **Indirect recipients (non-users):** BBEX clients who receive exported A4 PDF invoices and spreadsheet-ready service breakdowns, without ever accessing the application directly.

## Product Purpose

BBEX — Módulo Financeiro is BBEX's unified internal financial workspace for service pricing, client and service management, recurring/one-time billing and invoice emission, and monthly CNPJ expense closing with tax-reserve accounting. Success means running day-to-day pricing, billing, and Simples Nacional tax reconciliation accurately and with low friction in one tailored tool instead of fragmented spreadsheets or generic ERPs.

## Positioning

Unifies three workflows that generic ERPs and ad-hoc spreadsheets handle separately for a Brazilian service CNPJ:
1. **Markup por Dentro pricing** (inside-margin calculation supporting hourly items, fixed costs, target-price buffers, and internal `isBBEX` items).
2. **Client-safe billing outputs** (proportional *rateio* breakdowns for spreadsheets and frozen A4 Pix PDF invoices that present exact totals without revealing internal markups or buffers).
3. **Simples Nacional accrual (*Regime de Competência*) tax-reserve closing** (monthly DAS/DARF provisioning, ledger tracking, conciliation adjustments, addendums, and RBT12 limit alerts alongside legacy *Caixa* history).

## Operating Context

- **Business environment:** Brazilian Simples Nacional CNPJ operations in `pt-BR` and BRL (DAS, DARF, Pró-Labore, Antecipação de Lucros, RBT12, bank-issued Pix BR Code payloads).
- **Usage rituals:** Quoting and adjusting client services, tracking recurring monthly invoices and late fees/interest, attaching payment receipts, issuing client-facing A4 PDFs, and performing monthly CNPJ closing and tax conciliation.
- **Viewing environments:** Used across desktop and mobile browsers (down to 360px width), including moments where screens may be shared or viewed around others—supported by a local value-privacy masking toggle.

## Capabilities and Constraints

- **Confirmed capabilities:**
  - Global overview dashboard and monthly expense evolution charts.
  - Client and service management (one-time and recurring services; hourly, fixed, target-price buffer, and internal `isBBEX` line items).
  - Client-facing proportional breakdown (*Detalhamento para o Cliente*) with exact cent-level rounding and TSV/HTML spreadsheet copy.
  - Recurring and one-time invoice tracking with configurable late fees, daily interest, carry-over charges, payment receipt storage, Pix EMV/CRC16 payload validation + QR generation, and A4 PDF/print emission (`BBX-YYYYMM-XXXX` frozen snapshot with selectable text).
  - Monthly CNPJ expense closing supporting *Caixa* and *Competência* regimes, Tax Reserve ledger, transition liability reconciliation, post-closing addendums, and RBT12 threshold alerts.
  - Global default parameters, invoice issuer configuration, didactic pricing guide (*Entenda o Cálculo*), and local-only value privacy mode and theme preference.
- **Confirmed technical constraints:**
  - Zero-build static web SPA (Vue 3 Global Build, Tailwind Play CDN, Firebase Auth + Firestore, relative asset paths) deployable directly on static hosting such as GitHub Pages.
  - Write-safe cloud persistence (`isDataReady` hydration gate, debounced sync, schema migrations in `loadData()`, payment receipts stored in a Firestore subcollection).
  - Emitted A4 PDF invoices must always render unmasked values regardless of the on-screen privacy toggle.
- **Open / undecided facts:**
  - Specific BBEX service-line positioning and formal external voice/copy guidelines beyond current invoice text have not been documented yet.

## Brand Commitments

- **Product name:** BBEX — Módulo Financeiro.
- **Official brand assets (`images/`):** `bbex-logo-light.png`, `bbex-logo-dark.png`, `bbex-logo-small.png`, and `bbex-icon.png` (source `*-transparent.png` originals must remain untouched).
- **Identity constraint:** Must adhere to official BBEX Brand Guidelines (visual tokens and implementation details belong in `DESIGN.md` / `ARCHITECTURE.md`, not here).

## Evidence on Hand

- Working production SPA (`index.html`, `js/app.js`, `js/invoice.js`, `js/pix.js`, `js/tax-reserve.js`, `css/styles.css`, `css/invoice.css`).
- Technical and domain architecture reference (`ARCHITECTURE.md`).
- Automated tax-reserve math unit tests (`tests/tax-reserve.test.mjs`).
- Official BBEX logo assets (`images/`).
- **Absences (do not fabricate):** No public marketing copy, external customer testimonials, case studies, pricing tiers, or press mentions (internal tool).

## Product Principles

1. **Single-flow financial continuity:** Pricing, billing, invoicing, and CNPJ tax-reserve closing stay connected so figures move cleanly from service quote to monthly tax conciliation.
2. **Strict internal vs. client-facing boundary:** Internal margins, buffers, and privacy-masked on-screen figures stay private; client-facing breakdowns and A4 Pix PDFs show exact, clean totals without exposing internal calculations.
3. **Zero-tooling simplicity:** Preserve the no-build static SPA architecture and relative-path deployment model so shipping and maintenance stay frictionless.
4. **Financial data integrity first:** Gate cloud writes behind full hydration, migrate legacy records safely, and freeze emitted invoice snapshots so historical records remain trustworthy.
5. **Operational clarity on every screen:** Keep daily pricing, invoicing, and closing workflows scannable and accurate from 360px phones to wide desktops.

## Accessibility & Inclusion

- Documented minimum 4.5:1 text contrast floor across both light and dark themes (`ARCHITECTURE.md`).
- Keyboard-accessible custom tooltips (`aria-label` + focus reveal) and no horizontal page overflow at 360px–390px viewports.
- No formal external accessibility audit or compliance certification has been established beyond these baseline rules.
