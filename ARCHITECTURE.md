# Architectural Document & Developer/LLM Guide: BBEX Módulo Financeiro

This document provides a comprehensive technical overview of the BBEX Módulo Financeiro Single Page Application (SPA). It is specifically structured to guide AI models (LLMs) and software engineers in understanding, maintaining, and extending the codebase safely and effectively.

---

## 1. Overview & Core Philosophy

**BBEX — Módulo Financeiro** is a standalone Single Page Application for service pricing, client management, recurring billing/invoicing tracking, and business expense (CNPJ) closing analytics.

### Key Characteristics:
* **Split by responsibility**: The Vue in-DOM template lives in [`index.html`](file:///home/afonso/Workspaces/BBex/markup-por-dentro/index.html), custom styles in [`css/styles.css`](file:///home/afonso/Workspaces/BBex/markup-por-dentro/css/styles.css), the Tailwind Play CDN config in [`js/tailwind.config.js`](file:///home/afonso/Workspaces/BBex/markup-por-dentro/js/tailwind.config.js), and reactive state/business logic/Firebase persistence in [`js/app.js`](file:///home/afonso/Workspaces/BBex/markup-por-dentro/js/app.js).
* **No Build Step / Zero Tooling Setup**: Runs directly in the browser via CDN script tags (Vue 3 ESM, Tailwind CSS, Chart.js, Lucide Icons, Firebase v10 SDK). All local assets use relative paths, so the app works unchanged on GitHub Pages (including project subpaths like `/repo/`).
* **Mobile-first shell**: The sidebar becomes an off-canvas drawer below `1024px` (`isMobileMenuOpen`), with a compact top bar and shared responsive utility classes described in §8.4. Service items render as stacked cards on small screens instead of a horizontally scrolled table.
* **Branding assets**: Official logos/icons live in [`images/`](file:///home/afonso/Workspaces/BBex/markup-por-dentro/images). Use the pre-cropped `bbex-logo-light.png` (navy, light theme) and `bbex-logo-dark.png` (white, dark theme) through `dark:hidden` / `hidden dark:block`; `bbex-logo-small.png` is the favicon.
* **Write-safe bootstrap**: Until the user document is fully loaded (`isDataReady === true`), the app shows a blocking loading screen and `saveData()` is a no-op. See §7.3.
* **Global topbar**: A toolbar above `<main>` hosts the cloud-sync indicator and the user menu (email, local theme switch, logout with confirmation). The sidebar only holds brand + navigation.
* **Local-only theme**: Light/dark is stored in `localStorage` (`bbex-theme`) and defaults to the OS `prefers-color-scheme`; it is never written to Firestore.
* **Self-Contained Reactive Architecture**: Powered by Vue 3 Global Build (`createApp`) with reactive data, computed properties, watchers, and methods.

---

## 2. Technology Stack & CDNs

| Component | Technology | Source / Version | Purpose |
|---|---|---|---|
| **Framework** | Vue 3 (Global Build) | `unpkg.com/vue@3/dist/vue.global.js` | Reactive UI, state management, modal logic |
| **Styling** | Tailwind CSS | `cdn.tailwindcss.com` | Utility-first responsive design, dark mode (`class` strategy) |
| **Backend & Database** | Firebase SDK v10 | `www.gstatic.com/firebasejs/10.9.0/` | Authentication & Firestore NoSQL document database |
| **Icons** | Lucide Icons | `unpkg.com/lucide@latest` | Iconography (rendered via DOM scanning) |
| **Charts** | Chart.js | `cdn.jsdelivr.net/npm/chart.js` | Interactive financial trend charts |
| **QR Code** | qrcode-generator | Self-hosted `js/vendor/qrcode-generator.js` (MIT) | Pix QR rendering (SVG/PNG) — no CDN dependency |
| **PDF export** | html2canvas + jsPDF | `cdn.jsdelivr.net/npm/html2canvas@1.4.1`, `cdn.jsdelivr.net/npm/jspdf@2.5.2` | Rasterize the A4 invoice document and save it as `.pdf` |
| **Typography** | Inter Font | `fonts.googleapis.com` | Modern, clean UI typography |

---

## 3. Directory Structure

```text
markup-por-dentro/
├── index.html              # HTML shell + Vue in-DOM template (all views and modals)
├── css/
│   ├── styles.css          # Custom CSS (scrollbars, transitions) + responsive helpers
│   └── invoice.css         # A4 invoice document + print rules (see §8.7)
├── js/
│   ├── theme-init.js       # Head bootstrap: applies the saved/OS theme + privacy classes before paint
│   ├── tailwind.config.js  # Tailwind Play CDN config: brand palette + design tokens (see §7.4)
│   ├── invoice.js          # Pure invoice helpers: defaults, rateio, numbering, validation, formatting
│   ├── pix.js              # Pix payload normalization/validation (CRC16) + QR generation
│   ├── tax-reserve.js      # Pure Tax Reserve helpers: accrual math, ledger, coverage, RBT12, guards
│   ├── vendor/
│   │   └── qrcode-generator.js  # Vendored MIT QR encoder (exposes global `qrcode`)
│   └── app.js              # Vue app (data, computed, watch, methods) + Firebase integration
├── images/                 # Branding (see below)
│   ├── bbex-logo-light.png # Cropped logo for light backgrounds (navy)
│   ├── bbex-logo-dark.png  # Cropped logo for dark backgrounds (white)
│   ├── bbex-logo-small.png # Favicon (white background)
│   ├── bbex-icon.png       # Cropped symbol only
│   └── *-transparent.png   # Original full-canvas source files (keep untouched)
├── favicon.svg             # Legacy icon (no longer linked)
└── ARCHITECTURE.md         # Architectural guide for LLMs & developers (this document)
```

**Load order in `<head>` (important)**: `js/theme-init.js` (applies the `dark` and `hide-values` classes before first paint based on `localStorage`/OS) → Tailwind CDN script → `js/tailwind.config.js` → other CDN libs → `css/styles.css`. Vue itself is the global build, and `js/app.js` is a native ES module loaded at the end of `<body>` (`type="module"` is deferred, so `#app` already exists when it runs). Keep the Tailwind config as a classic (non-module) script *after* the CDN script, otherwise `tailwind` is undefined.

---

## 4. Application Architecture & Execution Lifecycle

```mermaid
flowchart TD
    A[Page Loaded] --> B[Firebase Auth Observer initialized]
    B --> C{Authenticated?}
    C -- No --> D[Show Login Screen]
    C -- Yes --> E[Blocking loading screen: isInitializing = true]
    E --> F[Load User Data from Firestore]
    F --> G[Run Schema Migrations in loadData]
    G --> H[Compute Invoice Statuses]
    H --> I[Flush load-time watchers, set isDataReady = true]
    I --> J[Apply URL Route Hash]
    J --> K[Render Main App View & Call refreshIcons]
    F -- read error --> L[Keep blocked: loadError + Tentar novamente / Sair]
```

### Lifecycle Steps:
1. **App Mount (`mounted`)**: Initializes Firebase Auth observer (`onAuthStateChanged`).
2. **Authentication Check**:
   - Unauthenticated: Shows Login modal (`!isAuthenticated`).
   - Authenticated: Fetches user document `users/{userUid}` from Firestore.
3. **Migration & Initialization**:
   - Keeps `isInitializing` true, so the full-screen loader blocks every interaction.
   - Executes `loadData()` which runs safety fallbacks & schema migrations for backward compatibility.
   - Runs `computeAllInvoices()` to calculate overdue states, carry-over charges, and recurring invoice generation.
   - Waits one `nextTick` and only then sets `isDataReady = true`, so watchers fired by hydration never write to Firestore. Explicit migrations are saved afterwards.
   - Reads URL hash via `applyRoute()` (e.g. `#dashboard/clientId/invoices/serviceId`).
   - Mounts view and triggers `refreshIcons()`.
   - On read failure, `loadData()` returns `false`: the loader stays on screen with `loadError` and retry/logout buttons instead of exposing default data.

---

## 5. Core Data Schema (Firestore & State)

The application state lives inside Vue's `data()` object and is synchronized to Firestore as a single document per user (`users/{userUid}`), with heavy file payloads offloaded to a subcollection.

### 5.1 Root State (`users/{userUid}`)
```ts
interface UserDocument {
  // Note: theme (isDark) is NOT stored here anymore — it lives in localStorage.
  globalParams: {
    hourlyRate: number;     // Default hourly rate (R$)
    profitMargin: number;   // Default profit margin (%)
    taxMargin: number;      // Default tax margin (%)
  };
  issuer: Issuer;           // Invoice receiver (BBEX) — see §5.5
  clients: Client[];
  expensesHistory: ExpenseClosing[];
  taxReserve: TaxReserveState; // Tax Reserve (Regime de Competência) — see §5.4
}
```

### 5.2 Client & Service Data Schema
```ts
interface Client {
  id: string;              // Random base36 string
  name: string;
  description: string;
  // Billing (payer) data — optional in the CRUD, required to issue an invoice
  document?: string;       // CNPJ (14 digits) or CPF (11 digits)
  address?: string;        // Street, number, complement
  district?: string;
  city?: string;
  state?: string;          // UF
  zip?: string;            // CEP (8 digits)
  email?: string;
  phone?: string;
  services: Service[];
}

interface Service {
  id: string;
  name: string;
  type: 'one-time' | 'recurring';
  isActive: boolean | null;   // Active state for recurring services
  hourlyRate: number;
  profitMargin: number;       // Individual profit margin (%)
  taxMargin: number;          // Individual tax margin (%)
  isCollapsed: boolean;       // UI accordion state
  items: ServiceItem[];
  billing: BillingSettings;
  invoices: Invoice[];
}

interface ServiceItem {
  id: string;
  name: string;
  type: 'hourly' | 'fixed' | 'buffer';
  value: number;              // Hours for 'hourly', R$ for 'fixed' / target price for 'buffer'
  isBBEX?: boolean;           // Internal item whose revenue counts toward profit
}
```

### 5.3 Billing & Invoicing Schema
```ts
interface BillingSettings {
  enabled: boolean;
  startDate: string;           // 'YYYY-MM-DD'
  dayOfMonth: number;          // Day of month for recurring billing (1-31)
  dueDays: number;             // Days to pay after issue date
  lateFeeType: 'percent' | 'fixed';
  lateFeeValue: number;        // e.g. 2.0 (%) or fixed R$
  dailyInterestRate: number;   // e.g. 0.033 (% per day)
}

interface Invoice {
  id: string;
  period: string;              // 'one-time' or 'YYYY-MM'
  issueDate: string;           // 'YYYY-MM-DD'
  dueDate: string;             // 'YYYY-MM-DD'
  baseAmount: number;
  status: 'pending' | 'overdue' | 'paid';
  manual?: boolean;            // True when created manually before/outside auto-generation
  ignoredInClosing?: boolean;  // Exclude from CNPJ closing calculations
  fechamentoId?: string;       // Linked CNPJ closing ID
  carryOver?: {
    lateFee: number;
    interest: number;
    fromPeriod: string;
    description: string;
  };
  payment?: {
    date: string;
    paidAmount: number;
    notes?: string;
    receiptName?: string;
    receiptMimeType?: string;
    // Note: base64 file data is stored in Firestore subcollection `users/{uid}/receipts/{invoiceId}`
  };
  pixCode?: string;          // Pix "copia e cola" (BR Code payload) chosen for this invoice
  emission?: InvoiceEmission; // Snapshot of the issued document (see §5.5)
}
```

### 5.4 CNPJ Expense Closing & Tax Reserve Schema (`expensesHistory` & `taxReserve`)
```ts
type ClosingRegime = 'CAIXA' | 'COMPETENCIA';
type ClosingStatus = 'HISTORICO' | 'PROVISIONADO' | 'CONCILIADO';

interface ClosingAddendum {
  id: string;
  date: string;                  // 'YYYY-MM-DD'
  description: string;
  faturamentoExtra: number;      // Added to RBT12 and total revenue of the month
  aliquotaAplicada: number;      // Provision % (0 when APENAS_RBT12)
  impostoProvisionadoExtra: number;
  saldoLiquido: number;          // faturamentoExtra - impostoProvisionadoExtra
  destinoSaldoLiquido: 'PROXIMO_FECHAMENTO' | 'MANTER_NA_RESERVA' | 'APENAS_RBT12';
  aplicadoNoFechamentoId?: string | null;
  timestamp: number;
}

interface ExpenseClosing {
  id: string;
  month: string;              // e.g. 'Janeiro 2027'
  faturamento: number;        // Gross revenue
  das: number;                // CAIXA: paid DAS | COMPETENCIA: 0 while PROVISIONADO, real DAS after CONCILIADO
  darf: number;               // CAIXA: paid DARF | COMPETENCIA: 0 while PROVISIONADO, real DARF after CONCILIADO
  proLaboreBruto: number;
  custos: number;
  proLaboreLiquido: number;   // CAIXA: proLaboreBruto - darf | COMPETENCIA: proLaboreBruto - darfEstimado
  lucro: number;              // Antecipação de Lucros
  aliquotaEfetiva: number;    // Effective tax % (provision % while open, real % after conciliated)
  timestamp: number;

  // Tax Reserve (Accrual / Competência) extensions — migrated with safe defaults in loadData()
  regime: ClosingRegime;      // Pre-existing records migrate to 'CAIXA'
  status: ClosingStatus;      // Pre-existing records migrate to 'HISTORICO'
  aliquotaProvisao?: number;
  impostoProvisionado?: number;
  darfEstimado?: number;
  conciliadoEm?: string | null;
  diferencaConciliacao?: number | null; // (provision + addendum taxes) - (das + darf)
  ajustePendenteValor?: number | null;  // Amount awaiting absorption (accounts for cushion under MANTER_NA_RESERVA)
  absorbedByCushion?: number;           // Deficit absorbed by reserve cushion
  ajusteAplicadoNoFechamentoId?: string | null; // Closing ID or sentinel ('MANTIDO_NA_RESERVA' | 'ABSORVIDO_PELA_RESERVA' | 'SEM_DIFERENCA')
  ajusteCompetenciaAplicado?: number;   // Prior conciliation adjustments absorbed in this closing
  creditoAdendosAplicado?: number;      // Prior addendum net balances absorbed in this closing
  adendos?: ClosingAddendum[];
}

type ReconciliationPolicy = 'DEVOLVER_AO_LUCRO' | 'MANTER_NA_RESERVA';
type LedgerMovementType =
  | 'SALDO_INICIAL'
  | 'CREDITO_PROVISAO'
  | 'CREDITO_PROVISAO_ADENDO'
  | 'APORTE_ADENDO'
  | 'DEBITO_GUIA'
  | 'AJUSTE_CONCILIACAO'
  | 'AJUSTE_MANUAL';

interface TaxReserveMovement {
  id: string;
  date: string;                 // 'YYYY-MM-DD'
  type: LedgerMovementType;
  amount: number;               // Positive = inflow; Negative = outflow
  description: string;          // Built with formatCurrency(), never money()
  fechamentoId?: string | null; // '__transition__' for transition liability debit
  adendoId?: string | null;
  referenceMonth?: string;
  timestamp: number;
}

interface TransitionLiability {
  enabled: boolean;
  month: string;
  estimatedAmount: number;      // Shown in open tax liability while PENDENTE
  allocatedAmount: number;      // Explicit base for reconciliation diff (never uses live ledger balance)
  status: 'PENDENTE' | 'CONCILIADO';
  dasReal?: number | null;
  darfReal?: number | null;
  conciliadoEm?: string | null;
  diferencaConciliacao?: number | null;
  ajustePendenteValor?: number | null;
  absorbedByCushion?: number;
  ajusteAplicadoNoFechamentoId?: string | null;
}

interface TaxReserveState {
  enabled: boolean;
  aliquotaProvisaoPadrao: number;
  destinoSobraConciliacao: ReconciliationPolicy;
  rbt12Limit: number;
  rbt12AlertPct: number;
  transitionLiability: TransitionLiability | null;
  movements: TaxReserveMovement[];
}
```

### 5.5 Invoice Issuer & Emission Snapshot
```ts
interface Issuer {              // Receiver data, edited in Configurações
  legalName: string;
  document: string;             // CNPJ
  address: string;
  district: string;
  city: string;
  state: string;                // UF
  zip: string;                  // CEP
  email: string;                // Required: contact shown in the header/footer
  phone: string;
  site: string;
  footerNote: string;           // e.g. "SAC: contato@bbex.com.br"
  bank: { name: string; agency: string; account: string };  // Optional footer data
}

interface InvoiceEmission {     // Stored in Invoice.emission after issuing
  number: string;               // 'BBX-YYYYMM-XXXX' (or 'BBX-YYYYMMDD-XXXX' for one-time), editable
  issuedAt: string;             // 'YYYY-MM-DD'
  dueDate: string;              // 'YYYY-MM-DD'
  periodLabel: string;          // 'Novembro 2026' (default: previous month)
  serviceName: string;
  payer: { name, document, address, district, city, state, zip, email, phone };
  receiver: { legalName, document, address, district, city, state, zip, email, phone, site, footerNote };
  lines: { id: string; description: string; detail: string; amount: number }[];
  discount: number;
  notes: string;                // Free text above the footer
  instructions: string;         // Late fee / interest text
  pixPayload: string;           // Pix code used in this document (came from Invoice.pixCode)
  total: number;                // Subtotal - discount, frozen at emission time
  emittedAt: string;            // ISO timestamp
}
```

`issuer` is a **root-level** field of `users/{userUid}` (it is written by `saveData()` together with
`globalParams`, `clients` and `expensesHistory`). Invoices issued before this feature simply have no
`emission` — the modal rebuilds every field from the invoice/service/client each time it opens.

---

## 6. Financial & Pricing Mathematics Engine

Pricing logic uses **Markup por Dentro** (inside margin pricing). Margins are expressed as percentages of the final selling price, not cost additions.

### 6.1 Markup Divisor Formula
$$\text{Divisor} = 1 - \left( \frac{\text{taxMargin}}{100} + \frac{\text{profitMargin}}{100} \right)$$

### 6.2 Item Subtotal Logic (`calculateItemSubtotal`)
* **Hourly (`type === 'hourly'`)**:
  $$\text{Subtotal} = \text{item.value} \times \text{service.hourlyRate}$$
* **Fixed (`type === 'fixed'`)**:
  $$\text{Subtotal} = \text{item.value}$$
* **Price Adjustment / Buffer (`type === 'buffer'`)**:
  Target final price is specified in `item.value`. The required buffer cost is computed as:
  $$\text{otherCosts} = \sum \text{subtotal of non-buffer items}$$
  $$\text{bufferSubtotal} = (\text{targetFinalPrice} \times \text{Divisor}) - \text{otherCosts}$$

### 6.3 Final Selling Price (`calculateFinalPrice`)
$$\text{Total Costs} = \sum \text{subtotal of all items}$$
$$\text{Final Price} = \frac{\text{Total Costs}}{\text{Divisor}}$$

### 6.4 Taxes & Profit Breakdown
* **Taxes (`calculateImpostos`)**:
  $$\text{Impostos} = \text{Final Price} \times \left( \frac{\text{taxMargin}}{100} \right)$$
* **Profit (`calculateLucro`)**:
  Lucro combines standard margin profit plus buffer subtotals and internal BBEX items:
  $$\text{Lucro} = \left( \text{Final Price} \times \frac{\text{profitMargin}}{100} \right) + \text{bufferSubtotal} + \text{bbexSubtotal}$$

### 6.5 Client-Facing Breakdown (`clientInvoiceBreakdown`)
The service card exposes a **"Detalhamento para o Cliente"** action that opens a modal with the same
items the client is charged for, but without revealing markup, taxes or internal adjustments.

* **Buffer items are hidden.** `buffer` entries are internal pricing adjustments, not services. Their
  value is diluted proportionally into the real items.
* **Scaling factor**: $\text{factor} = \dfrac{\text{Final Price}}{\sum \text{subtotal of real items
  (type !== 'buffer', subtotal > 0)}}$. Each real item (including `isBBEX` items) is displayed as
  $\text{subtotal} \times \text{factor}$.
* **Exact totals**: values are rounded with the largest-remainder method so the displayed lines add
  up **exactly** to `calculateFinalPrice(service)` (never off by one cent).
* **Copy to spreadsheet**: the modal copies a TSV (plain text) **and** an HTML table with columns
  `Item` / `Valor (R$)`, so pasting into Google Sheets or Excel fills real cells.
* If the service has no real items (e.g. priced only through an adjustment), the modal shows a single
  "Serviço" line carrying the final price so the breakdown is never empty.

---

## 7. Key Application Modules & Routing

### 7.1 View Routing (`currentView` & URL Hashes)
Navigation relies on `window.location.hash` parsed by `applyRoute()`:
* `#dashboard`: Overview dashboard with metrics across all clients and Chart.js expense evolution.
* `#dashboard/{clientId}`: Selected client workspace with services accordion.
* `#dashboard/{clientId}/invoices/{serviceId}`: Specific service invoice management grid.
* `#expenses`: CNPJ monthly expense closing manager.
* `#settings`: Global default parameter configuration.
* `#formulas`: Informational guide explaining the pricing formula.

### 7.2 Lucide Icons Integration Pattern (CRITICAL)
Lucide icons are SVG icons injected by scanning the DOM for `<i data-lucide="..."></i>`.
Because Vue continuously updates and re-renders the DOM, dynamically rendered icons will disappear unless re-initialized.

**Rule**: Whenever changing views, opening modals, or mutating items/services, call `this.refreshIcons()` wrapped in Vue's `nextTick`:
```javascript
refreshIcons() {
  nextTick(() => {
    if (window.lucide) {
      window.lucide.createIcons();
    }
  });
}
```

### 7.3 Data Persistence & Debounced Cloud Sync
* State changes trigger deep watchers on `clients`, `expensesHistory`, `taxReserve`, `issuer`, and `globalParams`. Theme changes never call `saveData()`.
* **Theme**: `isDark` is initialized from `localStorage["bbex-theme"]` (`'dark'`/`'light'`); when absent, `prefers-color-scheme` decides. A `matchMedia` listener keeps following the OS while no preference is stored; `toggleTheme()` persists the explicit choice. `applyTheme()` runs at mount so loading/login already use the right theme.
* **Load gate (critical)**: `saveData()` returns immediately while `isDataReady` is `false`. `loadData()` starts by clearing pending sync timers, and only enables writes after hydration + one `nextTick`. This prevents load-induced overwrites/races on Firestore. `logout()` also drops pending timers and readiness. Never call `saveData()` from hydration code without re-enabling the gate afterwards.
* `saveData()` debounces writes to Firestore by 1000ms to avoid unnecessary API calls.
* UI reflects sync status in the global topbar, next to the user menu (`syncStatus`: `'synced'` \| `'syncing'` \| `'error'`).
* **Firestore Payload Guard**: Large files (e.g. invoice payment receipt base64 strings) MUST NOT be saved in the user's primary document. They are stored in `users/{userUid}/receipts/{invoiceId}` to keep the main user document well under Firestore's 1MB limit.

### 7.4 Design System & Brand Colors
All colors live in [`js/tailwind.config.js`](file:///home/afonso/Workspaces/BBex/markup-por-dentro/js/tailwind.config.js) — never hardcode hex values in the HTML.

* **Official palette** (BBEX Brand Guidelines): `#0A1653` (navy, 40%) and `#FFFCFC` (paper, 60%). Official pairing: navy on paper.
* `brand` scale = navy ramp derived from `#0A1653` (OKLCH hue 267°). `brand-900` is the exact brand navy; `brand-500`/`brand-600` are the CTA backgrounds; `brand-300`/`brand-400` are the accents used on dark surfaces (`dark:text-brand-400`).
* `slate` is **overridden** with brand-tinted neutrals: `slate-50 = #FFFCFC` (light background) and `slate-900 = #0C1236` / `slate-950 = #050A26` (dark background). That is why components can keep using `bg-slate-50`/`dark:bg-slate-900` unchanged — the light/dark semantics stay, only the hue changes.
* Semantic colors are reserved for meaning and never used decoratively: `emerald` (profit/paid), `amber` (taxes/pending), `red`/`rose` (expense/overdue).
* Theme-dependent literals outside Tailwind: scrollbar colors in [`css/styles.css`](file:///home/afonso/Workspaces/BBex/markup-por-dentro/css/styles.css) (CSS variables) and the Chart.js series in `renderExpenseChart()` (navy series swaps `brand-400`/`brand-600` by theme). `<meta name="theme-color">` is updated by `applyTheme()`.
* Contrast floor: 4.5:1 for text, both themes. Verify any new pairing before shipping.

### 7.5 Value privacy mode
The eye button in the topbar (between the sync indicator and the user menu) masks every monetary value.

* **State**: `hideValues` (+ `toggleValues()`), persisted in `localStorage["bbex-values-hidden"]` and mirrored to the `hide-values` class on `<html>` (also applied by `js/theme-init.js` before first paint). No writes to Firestore.
* **Template rule**: use `money(value)` for every displayed amount — it returns `R$ ••••` while hidden and otherwise delegates to `formatCurrency()`. **Never** call `formatCurrency()` from the template, and never use `money()` to build strings that get persisted (invoice descriptions use `formatCurrency()` on purpose).
* **Inputs**: monetary fields carry the `data-money` attribute; `css/styles.css` blurs them (`.hide-values [data-money]`) and clears the blur on `:focus`, so values are only visible while being edited.
* **Chart**: `renderExpenseChart()` masks the Y ticks and the tooltip, and the `hideValues` watcher re-renders it (same pattern as the theme).
* **Out of scope by design**: the didactic examples in “Entenda o Cálculo” (e.g. “R$ 100 → R$ 125”) are static text, not user data.

---

## 8. Development Guidelines & Checklist for LLMs

When introducing new features or refactoring this app, follow these mandatory rules. Put markup in [`index.html`](file:///home/afonso/Workspaces/BBex/markup-por-dentro/index.html), custom CSS in [`css/styles.css`](file:///home/afonso/Workspaces/BBex/markup-por-dentro/css/styles.css) and any JS in [`js/app.js`](file:///home/afonso/Workspaces/BBex/markup-por-dentro/js/app.js) — never reintroduce inline `<style>` or application logic in the HTML.

### 8.1 Modifying Vue Template vs State
1. **DOM Elements & Modals**: Place modal HTML in the main `<template v-else>` block inside `<div id="app">`. Controlled by boolean state variables (e.g., `showMyNewModal`).
2. **State & Reactive Data**: Define initial properties in `data()`. Always ensure proper initialization to prevent `undefined` reactivity errors.
3. **Form Inputs & Currency Parsing**:
   - Use `parseBrCurrency(value)` when reading monetary values from text inputs (converts `"1.250,50"` or `"1250.50"` to numbers).
   - Use `formatCurrency(number)` for displaying formatted BRL values (`R$ 1.250,50`).

### 8.2 Adding New Entity Attributes or Schema Modifications
When adding a new property to `Client`, `Service`, `ServiceItem`, or `Invoice`:
1. Initialize the default property in creation methods (`createClient`, `createService`, `createItem`, etc.).
2. Add migration safety logic inside `loadData()` to populate default values for pre-existing records stored in users' Firestore databases.

### 8.3 Deleting Entities (Safety Modal Protocol)
Deleting clients or services uses `showDeleteModal` and requires textual typing verification (`isDeleteConfirmed`).
Deleting items, expenses, or invoices auto-confirms without text input. Always check `deleteEntityType` handling in `executeDelete()`.

### 8.4 Responsive / Mobile Conventions
The app must remain usable from ~360px-wide phones to wide desktops.

* **App shell**: `<aside>` is `fixed` and slides in via `isMobileMenuOpen` below `lg` (`1024px`); above `lg` it is `lg:relative` and always visible. The mobile top bar (`lg:hidden`) hosts the hamburger. The drawer closes automatically through watchers on `currentView` and `selectedClientId`, plus a click handler on the navigation area.
* **Sidebar brand lockup**: the sidebar header is exactly `h-14` (56px) — the same as the topbar — so both bottom borders form one continuous horizontal rule; `pl-8` puts the logo at `x = 32px`, aligned with the left edge of the nav buttons. Composition is the official wordmark (`h-6`) plus a bordered pill with the module name (`text-[9.5px]`, `tracking-[0.12em]`, hidden below `sm` so it never collides with the drawer close button). Sidebar section labels use the same `tracking-[0.12em]`, and the login card reuses the pill under the logo.
* **Viewport height**: `css/styles.css` forces `height: 100dvh` on `html, body` when supported, so mobile browser chrome does not cut the layout. Keep the app a fixed-height shell with internal scroll areas; do not use `min-h-screen` for views.
* **Helper classes (mobile-only rules live in `css/styles.css`)**:
  * `.app-header` — on `<1024px`: auto height, `flex-wrap`, reduced padding. Apply to every view `<header>`.
  * `.view-pad` — on `<640px`: `1rem` padding. Apply to the scroll container/body of each view.
  * `.modal-root` / `.modal-panel` — applied to every modal overlay/panel: on `<640px` the overlay gets padding and the panel is `max-width: 100%` with `max-height: calc(100dvh - 1.5rem)` and vertical scroll.
* **Tables**: wrap every table in an `overflow-x-auto` container and give the `<table>` a sensible `min-w-[...]` so columns stay readable instead of squashing. Items tables stay desktop-only (`hidden lg:block`) and are mirrored by stacked cards (`lg:hidden`) on mobile.
* **Service card**: header shows title + final price on the same line (`items-center`), stats (`R$ x/h`, `Lucro %`, `Impostos %`) and tags below, plus a single kebab menu. The accordion uses **two distinct icons** toggled with `v-show` wrappers: `chevron-down` expanded and `chevron-right` collapsed (never put `v-show` directly on a Lucide `<i>` — Lucide replaces it with an `<svg>` and Vue loses the node). The menu state is `openServiceMenuId` (+ `serviceMenuOpenUp`/`serviceMenuMaxHeight` for flip direction and clamping) and actions flow through `serviceMenuAction(action, service)`; a transparent backdrop closes it on outside click, the card becomes `overflow-visible` only while open, and icons are refreshed by the `openServiceMenuId` watcher.
* **Mobile item cards**: the items table is desktop-only (`hidden lg:block`); below `lg` each item renders as a card. Fixed-cost items show only the `CUSTO FIXO` tag (no extra label) and the subtotal right-aligned; hourly items also show `X h × R$ Y`. Buffer items use the amber card variant.
* **Verification**: at 390×844 and 360×640 there must be no horizontal scroll on `document.documentElement`; tables scroll only inside their own container.

### 8.5 Global Topbar & User Menu
* The topbar is always visible above `<main>` (`relative z-20`): hamburger + logo on mobile (logo and hamburger are `shrink-0` — without it the flex layout squashes the wordmark), and on the right the values-privacy eye + user menu.
* The **cloud sync status lives inside the user menu** (row `Sincronizado na Nuvem` / `Sincronizando...` / `Erro de sincronização`), not in the topbar — that frees room for the logo on narrow phones. The only topbar presence left is an `alert-circle` that appears (`v-show`) when `syncStatus === 'error'`.
* Tooltips must use the app's custom pattern (`group` + absolute chip `bg-slate-800 text-xs`), never the native `title` attribute. Keep `aria-label` for accessibility and add `group-focus-within:opacity-100` so keyboard users see it too.
* The user menu (`showUserMenu`) shows the full email in its header, the sync row, a **Tema** row with a switch (`toggleTheme`) and **Sair**. It is closed by a transparent fixed backdrop (`z-20`) and by navigating/logging in/out; the dropdown itself uses `z-30`.
* **Sair** opens `showLogoutModal` (standard modal, red accent) and only `confirmLogout()` calls `logout()`.
* Never write theme state to Firestore; `watch isDark` must only call `applyTheme()`.

### 8.6 Modal (popup) Standard
All modals follow the header used by “Detalhamento da Fatura”:
1. `p-5 sm:p-6` header with a **colored 10×10 icon badge**, title (`text-lg`, `leading-tight`) and a one-line **subtitle** (`text-xs`, `text-slate-500`).
2. Close button at the top-right with `aria-label="Fechar"` (`<i data-lucide="x">`). There is **no “Fechar” action in the footer**.
3. Footers use `flex justify-end gap-3` — actions are always right-aligned. Forms keep `Cancelar` + primary action; destructive actions use the red variant.
4. Icon/color map: clients `user-plus`/`user` (blue), services `briefcase` (brand), items `package` (blue), adjustments `target` (amber), deletion `alert-triangle` (red), expenses/payment `receipt` (brand/emerald), billing `settings-2` (brand), invoice `file-text` (brand), invoice emission `receipt-text` (brand), Pix `qr-code` (purple), breakdown `table` (emerald).
5. Dynamic titles are allowed (e.g. delete/expense); always add a short subtitle instead of repeating the body warning.
6. **Primary buttons** always use `text-white` on `bg-brand-500/600` — never `text-slate-900` (that pairing came from the old teal accent and becomes unreadable on the navy).
7. **Checkboxes** are a `peer` input + a sibling `div` for the box + a sibling `<i data-lucide="check">` revealed with `peer-checked:opacity-100`. The icon must be a **sibling** of the input: `peer-checked:` only matches following siblings, so nesting it inside the box keeps it permanently hidden.

---

### 8.7 Invoice emission (PDF)
The flow lives in the **invoices view** of a service: the `receipt-text` action of each row calls
`openEmissionModal(invoice)`.

1. **Defaults** come from `js/invoice.js → defaultEmission()`: payer from the client, receiver from
   `issuer`, due date from the invoice, **reference month = the month before `invoice.period`**
   (`defaultPeriodLabelForInvoice(invoice)`, falling back to `previousMonthLabel()` for `one-time` — so an anticipated `2027-01` invoice defaults to `Dezembro 2026`; the Dados tab offers previous/current/custom in a select), lines from
   `buildRateioLines()` (the service items are
   proportionally distributed over `invoice.baseAmount` with the largest-remainder method, plus a line
   for `carryOver` when it exists), instructions from the billing rules, and `number` from
   `buildInvoiceNumber()` (`BBX-YYYYMM-XXXX`, or `BBX-YYYYMMDD-XXXX` for `one-time`, derived from the invoice identity).
2. **Modal** (`Emitir Fatura`, `z-40`) has two tabs: `Prévia` (the real A4 document) and `Dados`
   (every field editable — texts, amounts, discount, notes). Client/settings modals are `z-50`, so they
   open **above** it; that is how the blocker shortcuts work.
3. **Blocking validation** — `validateEmission()` returns `[{ code, message, action }]`; while the list
   is not empty a red banner lists each pendency and `Imprimir`/`Baixar PDF` stay disabled.
   `action` → `issuer` (go to Configurações), `client` (open the client modal), `pix` (open the Pix
   modal), `form` (switch to the Dados tab).
4. **Pix** — the QR and the "copia e cola" come from `Invoice.pixCode` (the payload issued by the bank,
   stored by the Pix modal). It is validated with `validatePixPayload()` (EMV prefix + CRC16); an
   invalid/absent code blocks the emission. There is no Pix key in the issuer.
5. **Persist then export** — `persistEmission()` freezes the snapshot into `invoice.emission`
   (`saveData()`, so it respects `isDataReady`); only after that the document is rendered.
6. **Export** — `emitInvoice(mode)` clones `$refs.invoiceDoc` into a `#pdf-stage` appended to `<body>`:
   - `pdf`: `html2canvas` (scale 3) → flattened over white → `jsPDF` A4 (image drawn shifted up per
     page so content taller than one sheet is sliced), with an invisible selectable text layer
     (`renderingMode: 'invisible'`) overlaid across all visible text nodes of the document using
     measured DOM line rects (preserving exact Pix payload characters) so all invoice text can be
     selected and copied without altering the raster appearance, saved as
     `<cliente>-fatura-<mes-referencia>.pdf` (slugified, e.g. `testes-fatura-novembro-2026.pdf`).
     **Always flatten the canvas over an opaque white canvas before `toDataURL('image/jpeg')`**:
     html2canvas leaves sub-pixel seams with alpha < 1 along element edges, and a JPEG (no alpha)
     composites them over black, printing gray hairline columns that do not exist in the preview.
   - `print`: `window.print()` with `document.title` temporarily set to the file name; the stage is
     removed on `afterprint`.
   Do **not** re-enable `html2pdf.js`: it moves the source into its own `left:-10000px` container and
   html2canvas then crops the page with a horizontal offset (the document comes out cut on the left).
7. **Print/PDF pitfalls** (see `css/invoice.css`):
   - `#pdf-stage` must stay anchored at `left:0; top:0` (`z-index:-1`) — html2canvas crops from the
     document origin.
   - In `@media print` only `#pdf-stage` is made visible (`body * { visibility:hidden }` scope), so a
     document still mounted inside the modal can never be printed twice.
   - `.invoice-doc` uses `min-height: 295mm` (with `padding: 12mm 12mm 10mm`, giving a balanced
     `12mm` visual bottom margin on A4 while keeping 2mm headroom so raster rounding does not spill
     a blank second sheet).
   - The document is always **light** (independent of the app theme) and uses only hex/rgb colors,
     because html2canvas does not handle every modern color function.
   - Monetary values inside the document are **never** masked by the privacy mode: the PDF is the
     document delivered to the client.
   - The service breakdown uses **thin horizontal dividers only** (no vertical lines, no header
     fill). Totals live in the table `<tfoot>` so the amounts share the exact same column as the item
     values; `Subtotal`/`Desconto` only appear when there is a discount, otherwise just `Total`.
   - Never leave an element inside `.invoice-doc` with a non-transparent `border-color` and a zero
     `border-width`: the document resets them (`.invoice-doc, .invoice-doc * { border-color:
     transparent }`) and re-declares the borders it wants after that rule.
   - `html2canvas` measures font baselines using a temporary `<div><span>...</span><img></div>`
     appended directly to `<body>`, so `css/invoice.css` overrides Tailwind preflight's
     `img { display: block }` with `body > div:not(#app):not(#pdf-stage) > img { display: inline; }`
     to prevent text from shifting downward in the PDF.

---

## 9. Common Tasks & Implementation Recipes

### Recipe A: Adding a New View / Navigation Option
1. Add a new view name string (e.g., `'analytics'`) to `currentView` in `data()`.
2. Update `applyRoute()` to parse `#analytics`.
3. Add a sidebar navigation item with a corresponding `switchView('analytics')` action.
4. Create a `<div v-show="currentView === 'analytics'">` section in the `<main>` tag.

### Recipe B: Adding a New Service Item Type
1. Update `newItem` and `editItemData` forms in `data()`.
2. Add calculation logic to `calculateItemSubtotal(service, item)`.
3. Update modal options for selecting the item type in the HTML template.
4. Ensure `calculateServiceTotalCosts` and `calculateCustosParaPainel` handle the new type appropriately.

---

## 10. Summary Verification Checklist for LLM Edits
* [ ] Markup lives in [`index.html`](file:///home/afonso/Workspaces/BBex/markup-por-dentro/index.html), styles in [`css/styles.css`](file:///home/afonso/Workspaces/BBex/markup-por-dentro/css/styles.css) and logic in [`js/app.js`](file:///home/afonso/Workspaces/BBex/markup-por-dentro/js/app.js).
* [ ] `refreshIcons()` is invoked after state updates affecting icons.
* [ ] Brazilian currency strings are parsed using `parseBrCurrency()`.
* [ ] Schema additions are protected with defaults/migrations in `loadData()`.
* [ ] Binary file uploads use subcollections rather than polluting root user document state.
* [ ] New views use `.app-header`/`.view-pad`, new modals use `.modal-root`/`.modal-panel`, and new tables have a mobile counterpart or horizontal scroll.
* [ ] New service-level actions go into the kebab menu (`serviceMenuAction`), not as extra header buttons.
* [ ] Branding uses `images/bbex-logo-light.png` + `images/bbex-logo-dark.png` (never the 2000×2000 originals directly).
* [ ] Nothing writes to Firestore before `isDataReady`; hydration never triggers `saveData()`.
* [ ] New modals follow §8.6 (icon + title + subtitle + X, right-aligned footer, no footer “Fechar”).
* [ ] Accordion toggles use the `chevron-down`/`chevron-right` pair wrapped in `v-show` spans.
* [ ] Invoice emission keeps `#pdf-stage` at the document origin and hides everything else in `@media print` (§8.7).
* [ ] No horizontal page scroll at 390px and 360px widths.
