---
name: "BBEX — Módulo Financeiro"
description: "Quiet, executive ink-on-warm-paper financial workspace and A4 Pix invoicing system."
colors:
  sovereign-navy: "#0A1653"
  ledger-blue: "#3C57A9"
  ledger-blue-hover: "#4F69BB"
  cobalt-mist: "#7D96D7"
  brand-tint: "#EEF4FF"
  warm-paper: "#FFFCFC"
  ledger-canvas: "#F4F1F4"
  tinted-well: "#E6E3EC"
  hairline-rule: "#D2CFDD"
  muted-slate: "#9A99B3"
  muted-ink: "#6A6B8C"
  secondary-ink: "#353A63"
  elevated-dark: "#1C2148"
  midnight-ink: "#0C1236"
  abyss-canvas: "#050A26"
  pure-white: "#FFFFFF"
  profit-emerald: "#047857"
  profit-emerald-dark: "#34D399"
  tax-amber: "#B45309"
  tax-amber-dark: "#FBBF24"
  expense-crimson: "#BE123C"
  danger-red: "#DC2626"
  danger-red-hover: "#EF4444"
  expense-rose-dark: "#FB7185"
typography:
  display:
    fontFamily: "Inter, ui-sans-serif, system-ui, Segoe UI, Roboto, Helvetica, Arial, sans-serif"
    fontSize: "2.25rem"
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: "-0.025em"
  headline:
    fontFamily: "Inter, ui-sans-serif, system-ui, Segoe UI, Roboto, Helvetica, Arial, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Inter, ui-sans-serif, system-ui, Segoe UI, Roboto, Helvetica, Arial, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: "0em"
  body:
    fontFamily: "Inter, ui-sans-serif, system-ui, Segoe UI, Roboto, Helvetica, Arial, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: 1.45
    letterSpacing: "0em"
  label:
    fontFamily: "Inter, ui-sans-serif, system-ui, Segoe UI, Roboto, Helvetica, Arial, sans-serif"
    fontSize: "0.6875rem"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "0.12em"
  mono:
    fontFamily: "SFMono-Regular, ui-monospace, Menlo, Consolas, monospace"
    fontSize: "0.75rem"
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: "0.02em"
    fontFeature: "\"tnum\""
rounded:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
components:
  button-primary:
    backgroundColor: "{colors.ledger-blue}"
    textColor: "{colors.pure-white}"
    typography: "{typography.body}"
    rounded: "{rounded.sm}"
    padding: "8px 16px"
  button-primary-hover:
    backgroundColor: "{colors.ledger-blue-hover}"
    textColor: "{colors.pure-white}"
  button-secondary:
    backgroundColor: "transparent"
    textColor: "{colors.secondary-ink}"
    typography: "{typography.body}"
    rounded: "{rounded.sm}"
    padding: "8px 16px"
  button-danger:
    backgroundColor: "{colors.danger-red}"
    textColor: "{colors.pure-white}"
    typography: "{typography.body}"
    rounded: "{rounded.sm}"
    padding: "8px 20px"
  button-danger-hover:
    backgroundColor: "{colors.danger-red-hover}"
    textColor: "{colors.pure-white}"
  input-field:
    backgroundColor: "{colors.tinted-well}"
    textColor: "{colors.midnight-ink}"
    typography: "{typography.body}"
    rounded: "{rounded.sm}"
    padding: "8px 12px"
  nav-item-active:
    backgroundColor: "{colors.brand-tint}"
    textColor: "{colors.ledger-blue}"
    typography: "{typography.body}"
    rounded: "{rounded.sm}"
    padding: "8px 12px"
  status-chip-profit:
    backgroundColor: "{colors.brand-tint}"
    textColor: "{colors.profit-emerald}"
    typography: "{typography.label}"
    rounded: "{rounded.full}"
    padding: "2px 8px"
  kpi-card:
    backgroundColor: "{colors.pure-white}"
    textColor: "{colors.midnight-ink}"
    rounded: "{rounded.lg}"
    padding: "24px"
  modal-panel:
    backgroundColor: "{colors.warm-paper}"
    textColor: "{colors.midnight-ink}"
    rounded: "{rounded.lg}"
    padding: "24px"
---

# Design System: BBEX — Módulo Financeiro

## Overview

**Creative North Star: "The Private Ledger"**

BBEX — Módulo Financeiro is designed like a private executive ledger: quiet, disciplined, and composed for financial scrutiny. Every surface derives from a single navy-on-warm-paper lineage, allowing figures, margins, tax reserves, and client invoices to command full attention without visual noise. Whether reviewed at a desk in daylight, checked late at night in dark mode, or exported as an A4 Pix invoice for a client, the system speaks with the same calm authority.

It deliberately rejects loud fintech gradients, gamified dashboard widgets, and crowded ERP spreadsheets. Surfaces stay flat and orderly, separated by crisp hairline borders and subtle brand-tinted tonal steps rather than heavy chrome or decorative color. Color enters only when it carries financial meaning—profit, tax provision, or overdue risk—so an unusual figure stands out immediately on a quiet field.

**Key Characteristics:**
- Brand-tinted neutral surfaces anchored on Warm Paper (#FFFCFC) in light mode and Midnight Ink (#0C1236) / Abyss Canvas (#050A26) in dark mode.
- Sovereign Navy (#0A1653) brand anchor paired with Ledger Blue (#3C57A9) interactive actions and Cobalt Mist (#7D96D7) dark-mode accents.
- Flat tonal layering with crisp 1px borders; shadows reserved strictly for floating overlays, service cards, and the A4 invoice preview.
- Dual-context continuity: an adaptive light/dark internal workspace with privacy masking alongside an always-light, print-exact A4 client invoice sheet.

## Colors

A disciplined navy-and-warm-paper palette whose entire neutral scale carries the brand's subtle 267° navy undertone, keeping every light and dark surface cohesive while reserving chromatic color strictly for financial meaning.

### Primary
- **Sovereign Navy** (`#0A1653`): Official BBEX brand anchor used for the A4 invoice header band, document section titles, total figures, and high-authority brand moments.
- **Ledger Blue** (`#3C57A9`): Primary interactive CTA fill, active sidebar navigation text in light mode, and the light-theme revenue line in financial charts.
- **Ledger Blue Hover** (`#4F69BB`): Hover fill for primary buttons, standard 2px focus ring accent, checked radio/checkbox states, and RBT12 progress bar fill.
- **Cobalt Mist** (`#7D96D7`): Dark-mode interactive accent text, active navigation labels on dark surfaces, and the dark-theme revenue line in charts.
- **Brand Tint** (`#EEF4FF`): Soft light-mode icon well background and subtle active highlight pairing (complemented by 10% opacity Ledger Blue washes across both themes).

### Neutral
- **Warm Paper** (`#FFFCFC`): Official BBEX paper surface used for the sidebar, global topbar, modal panels, service cards, and A4 invoice info cards in light mode.
- **Ledger Canvas** (`#F4F1F4`): Receding light-mode main workspace backdrop and light scrollbar track, creating clear tonal separation behind elevated white cards.
- **Pure White** (`#FFFFFF`): Primary KPI cards, tables, dropdown menus in light mode, primary CTA labels, and the A4 print sheet base.
- **Tinted Well** (`#E6E3EC`): Light-mode form field fills inside modals, card hover washes, and subtle internal card borders.
- **Hairline Rule** (`#D2CFDD`): Primary light-mode structural dividers (sidebar rail, topbar rule, modal headers/footers, and service card borders).
- **Muted Slate** (`#9A99B3`): Dark-mode secondary copy, muted icons, chart axis labels in dark mode, and scrollbar thumb hover.
- **Muted Ink** (`#6A6B8C`): Light-mode captions, modal subtitles, chart axis labels in light mode, and helper copy.
- **Secondary Ink** (`#353A63`): Light-mode body labels, inactive navigation text, and dark-mode structural borders/scrollbar thumbs.
- **Elevated Dark** (`#1C2148`): Dark-mode modal inputs, dropdown panels, and subtle card header wells.
- **Midnight Ink** (`#0C1236`): Primary light-mode ink and A4 invoice body ink; also the primary dark-mode surface for the sidebar, cards, modals, and browser theme-color.
- **Abyss Canvas** (`#050A26`): Deepest dark-mode workspace canvas and dark scrollbar track.

### Semantic
- **Profit Emerald** (`#047857` light / `#34D399` dark, `#10B981` chart/icon): Reserved strictly for net profit, paid invoice states, healthy tax-reserve coverage, and cloud-synced status.
- **Tax Amber** (`#B45309` light / `#FBBF24` dark, `#F59E0B` chart/icon): Reserved strictly for taxes, pending states, open tax liability, buffer adjustments, RBT12 warnings, and syncing indicators.
- **Expense Crimson & Danger Red** (`#BE123C` / `#DC2626` light, `#EF4444` danger hover, `#FB7185` dark, `#E11D48` chart): Reserved strictly for overdue invoices, tax outflows, deficit coverage, sync errors, and destructive confirmations (`Excluir`, `Sair`).

### Named Rules
**The Navy-on-Paper Rule.** Every chrome surface and neutral border must come from the brand-tinted neutral ramp (`js/tailwind.config.js`), never untinted generic grays; light mode reads as Midnight Ink on Warm Paper, and dark mode inverts into the same navy family (`#0C1236` on `#050A26`). Audit test: inspect any container or divider in both themes and confirm no raw hex or default cool-gray neutral breaks the navy-tinted warmth.

**The Earned Color Rule.** Semantic emerald, amber, and rose/red are earned only by financial state (profit/paid, tax/pending/buffer, expense/overdue/destructive) and never used decoratively. Primary buttons always pair white text with Ledger Blue fills (`#3C57A9` / `#4F69BB`) to maintain the 4.5:1 text contrast floor in both themes. Audit test: every colored badge, text figure, or chart line must map directly to one of those three financial meanings.

## Typography

**Display / Body / Label-Mono Fonts:** `Inter` (`ui-sans-serif, system-ui, "Segoe UI", Roboto, Helvetica, Arial, sans-serif`) carries the entire interface and A4 print document, paired with system monospace (`SFMono-Regular, ui-monospace, Menlo, Consolas, monospace`) for Pix BR Code payloads and numeric alignment. Single-family geometric restraint keeps financial tables, inputs, and printed statements crisp and effortless to scan without typographic distraction.

### Hierarchy
- **Display** (700 weight, 30px–36px / `1.875rem`–`2.25rem`, 1.15 line-height, -0.025em tracking): Top-level view titles such as "Visão Geral" on the overview dashboard.
- **Headline** (700 weight, 24px / `1.5rem`, 1.25 line-height, -0.025em tracking): Client workspace headers and section anchors inside view headers.
- **Title** (600–700 weight, 18px–20px / `1.125rem`–`1.25rem`, 1.35 line-height): Modal titles, card section headers, service card titles, and primary KPI monetary figures.
- **Body** (400–500 weight, 14px / `0.875rem`, 1.45 line-height): Primary operational text, sidebar navigation items, form inputs, buttons, and table rows.
- **Label** (600–700 weight, 10px–12px / `0.625rem`–`0.75rem`, 1.3 line-height, uppercase with 0.05em–0.12em tracking in UI and 0.14em–0.18em on A4 invoice kickers): Sidebar section headings, module pill (`9.5px`), KPI micro-labels, table column headers, and status chips.
- **Mono** (400 weight, 12px / `0.75rem` UI or `7.6pt` print, 1.45 line-height, `0.02em` tracking, tabular figures): Pix "copia e cola" payload blocks, CNPJ/CPF numbers, and aligned financial columns (`tabular-nums`).

### Named Rules
**The Tabular Integrity Rule.** Every monetary amount in UI templates must render through the `money()` helper (never raw `formatCurrency()`) so privacy masking stays consistent, while A4 invoice tables and document codes enforce tabular numeral alignment (`tabular-nums`) and remain permanently unmasked for client delivery.

## Layout

The application operates as a fixed full-viewport shell (`100dvh`, vertical overscroll disabled) with internal scroll regions so navigation and top controls remain anchored while long service lists, invoice tables, and CNPJ ledgers scroll cleanly.

- **App shell & navigation rail:** A persistent `288px` left sidebar sits beside the main workspace at `1024px` (`lg`) and above; below `1024px` it collapses into an off-canvas slide-over drawer capped at `85vw` over a dark translucent backdrop.
- **Continuous top rule:** Both the sidebar brand lockup (`32px` left inset) and the global topbar share an exact `56px` height and bottom hairline border, forming one unbroken horizontal datum across the viewport.
- **Content containers & grids:** Primary views center inside a `1280px` max-width container with `32px` desktop padding collapsing to `16px` below `640px` (`.view-pad`). Overview KPIs flow `1 → 2 → 5` columns (`sm` / `lg`); Tax Reserve metrics flow `1 → 2 → 4` columns. Every data table sits inside a horizontal scroll wrapper on narrow viewports, while service line items switch from a desktop table to stacked cards below `1024px`.
- **Breakpoints & spacing rhythm:** Built on `4px` / `8px` / `16px` / `24px` / `32px` spacing steps across `640px` (`sm`), `768px` (`md`), and `1024px` (`lg`), verified for zero horizontal document overflow down to `360px` and `390px` phones.
- **A4 print layout:** Fixed `210mm × 295mm` sheet (`12mm 12mm 10mm` padding, `6mm` vertical section gap) previewed inside modals at `0.62` scale on desktop (`0.42` below `640px`) and cloned to `#pdf-stage` at the document origin (`0,0`) for raster PDF export and native `@media print`.

## Elevation & Depth

Surfaces rely primarily on tonal layering (Ledger Canvas `#F4F1F4` → Warm Paper `#FFFCFC` → Pure White `#FFFFFF` in light mode; Abyss Canvas `#050A26` → Midnight Ink `#0C1236` → Elevated Dark `#1C2148` in dark mode) paired with crisp `1px` borders. Shadows are applied sparingly to separate floating layers from the ledger plane.

**Shadow Vocabulary:**
- **Subtle Resting (`0 1px 2px 0 rgba(0, 0, 0, 0.05)`):** Grounded KPI metric cards, client summary strip, collapsed/inactive service cards, data containers, and select controls so white cards separate gently from the Ledger Canvas.
- **Action Lift (`0 10px 15px -3px rgba(79, 105, 187, 0.2), 0 4px 6px -4px rgba(79, 105, 187, 0.2)`):** Primary header/empty-state CTAs ("Adicionar Serviço", "Cadastrar Cliente") for tactile presence without heavy chrome.
- **Card / Drawer Elevation (`0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)`):** The login card and the off-canvas mobile sidebar drawer. Expanded active service cards lift slightly with `shadow-md` and a subtle brand-tinted border (`border-brand-300/80` / `dark:border-brand-500/35`).
- **Floating Overlay (`0 25px 50px -12px rgba(0, 0, 0, 0.25)`):** Modal panels, user account menu, and service kebab dropdowns, backed on modals by a `50%` Midnight Ink scrim with subtle backdrop blur (`4px`).
- **Document Preview Lift (`0 18px 40px -20px rgba(10, 22, 83, 0.45)`):** Sovereign-navy-tinted elevation framing the scaled A4 invoice sheet inside the emission modal; removed completely in print/PDF output.

### Named Rules
**The Earned Shadow Rule.** Flat tonal contrast and 1px hairline borders define resting hierarchy; deep drop shadows (`shadow-xl` / `shadow-2xl`) belong strictly to floating overlays, modals, menus, and the A4 preview frame—never stacked inside nested sub-cards.

## Shapes

The geometry follows a disciplined concentric radius progression where inner elements always step down neatly inside their parent containers:

- **Micro (`4px` radius):** Scrollbar thumbs and compact custom hover/focus tooltip chips.
- **Controls (`8px` radius):** Primary, secondary, and destructive buttons, text/date/select inputs, sidebar navigation items, segmented radio options, and the A4 Pix payload code plate.
- **Nested Wells (`12px` radius):** `40×40px` modal header icon badges, KPI icon wells, Tax Reserve inner metric tiles, dropdown menus, and A4 invoice header/party/payment blocks.
- **Primary Containers (`16px` radius):** Overview KPI cards, table/chart cards, service pricing accordion cards, and modal panels.
- **Empty States (`24px` radius):** Full-width dashed onboarding/empty-state frames on the overview canvas.
- **Pills (`9999px` radius):** Status and coverage chips, the "Módulo Financeiro" brand lockup pill, theme toggle switches, and RBT12 progress bars.

Borders stay `1px solid` (`#D2CFDD` / `#E6E3EC` light, `#1C2148` / `#353A63` dark), switching to `1px dashed` for empty-state placeholders and the sidebar "Novo Cliente" trigger. Inside the A4 invoice document, service tables use horizontal `1px` hairlines (`#E3E1E6`) with zero vertical rules and zero header fills.

## Components

Every component is built to feel quietly authoritative and tactile: clean edges, predictable spacing, crisp `1px` borders, and unambiguous interactive feedback.

### Buttons (Primary, Secondary, Destructive, Dashed Add)
Quietly authoritative triggers with clear hierarchy between primary action, quiet dismissal, and guarded danger.
- **Primary:** `8px` radius, Ledger Blue (`#3C57A9`) background, Pure White (`#FFFFFF`) medium `14px` text, `8px 16px` padding (`8px 20px` in modal footers). Transitions to Ledger Blue Hover (`#4F69BB`) on hover, `2px` focus ring on keyboard focus, subtle active press, and `70%` opacity with `not-allowed` cursor when disabled.
- **Secondary / Ghost:** `8px` radius, transparent background, Secondary Ink (`#353A63` light / `#9A99B3` dark) `14px` text, `8px 16px` padding. Darkens text and applies a subtle neutral wash on hover.
- **Destructive:** `8px` radius, Danger Red (`#DC2626`) background, Pure White text, `8px 20px` padding, shifting to `#EF4444` on hover. Disabled state drops to softened red fill at `70%` opacity until textual confirmation passes.
- **Dashed Add Trigger:** Full-width `8px` radius sidebar button with `1px dashed` border (`#9A99B3` / `#353A63`), transitioning on hover to Ledger Blue text, `50%` brand border, and `5%` brand tint fill.

### Form Inputs & Selects
Grounded, legible fields that stay unmistakable against paper and dark panels while protecting sensitive monetary amounts.
- **Anatomy:** `8px` radius, `8px 12px` padding (`32px` right padding on selects for chevron), Tinted Well (`#E6E3EC`) fill with `1px` border in light mode and Elevated Dark (`#1C2148`) fill with `#353A63` border in dark mode.
- **States:** Focus clears the default browser outline and applies a crisp `2px` Ledger Blue Hover (`#4F69BB`) ring (or `#EF4444` ring on destructive confirmation inputs). Error messages appear directly underneath in `12px` medium red. When value privacy mode is active, inputs carrying `data-money` apply `blur(5px)` at rest and snap sharp (`filter: none`) on `:focus`.

### Sidebar Navigation & Mobile Drawer
Calm, persistent wayfinding anchored to the left rail without visual clutter.
- **Anatomy:** `8px` radius full-width items with `8px 12px` padding, `12px` icon-to-label gap (`16px` Lucide icons), `14px` text.
- **States:** Resting items sit in Secondary Ink (`#353A63` light / `#9A99B3` dark) and gain a neutral wash on hover; the active route uses a `10%` Ledger Blue wash (`#EEF4FF` light tint equivalent) with Ledger Blue (`#3C57A9`) light / Cobalt Mist (`#7D96D7`) dark semibold text.

### Status & Coverage Chips
Compact, high-contrast pills that communicate financial state at a glance.
- **Anatomy:** Full pill (`9999px` radius), `2px 8px` padding, `10px` semibold uppercase text with generous tracking.
- **Color roles:** Paired `10%` semantic tint background with dark-enough foreground text (Profit Emerald `#047857` / `#34D399`, Tax Amber `#B45309` / `#FBBF24`, Expense Crimson `#BE123C` / `#FB7185`) and optional `20%` matching hairline border.

### KPI Metric Cards
Scannable ledger tiles for consolidated executive numbers.
- **Anatomy:** `16px` radius, `24px` padding, Pure White (`#FFFFFF`) light / Midnight Ink (`#0C1236`) dark surface, `1px` hairline border, subtle resting shadow. Features a `12px`-rounded tinted icon well paired with a semibold `16px` label above a bold `20px` BRL figure (truncated with tooltip when long).

### Standardized Modal Dialogs
Consistent, low-friction dialogs across every CRUD, billing, and reconciliation workflow.
- **Anatomy:** `16px` radius panel (`max-height: calc(100dvh - 1.5rem)` on mobile) over a blurred `50%` Midnight Ink scrim. Header (`20px–24px` padding) carries a `40×40px` (`12px` radius) semantic icon badge, `18px` semibold title, one-line `12px` muted subtitle, and top-right close button (`aria-label="Fechar"`). Footer (`24px` padding) right-aligns `Cancelar` + primary/destructive action with no redundant footer Close button.

### Signature Component: Service Pricing Accordion Card
The core *Markup por Dentro* calculation workspace per client service.
- **Anatomy:** Separated `16px` radius white cards (`shadow-sm` at rest, `shadow-md` + brand-tinted hairline when expanded; softened `bg-slate-50/90` tone when recurring and inactive). The clickable 2-line header displays an explicit chevron toggle (`chevron-down` / `chevron-right`), service name + inline status chips (recurrence in brand/neutral, billing status in semantic emerald/amber/crimson, active/inactive in emerald/neutral), right-aligned bold `tabular-nums` final price (`/mês` suffix for recurring), single kebab menu (`more-vertical`) housing all 5 actions, and a compact metadata line (`R$/h · Lucro % · Impostos % · N itens`). Expands into a white desktop line-item table (or stacked mobile cards) alongside a flat ledger-style *Detalhamento do Preço* panel featuring tightly grouped profit sub-rows, a 4px proportional stacked composition bar (Custos / Lucro / Impostos), and synced `Custos Totais` hover state.

### Signature Component: A4 Pix Invoice Document
Client-ready financial stationery rendered identically across modal preview, rasterized PDF, and browser print.
- **Anatomy:** Fixed `210mm × 295mm` Pure White sheet with `12mm` margins, anchored by a `12px`-rounded Sovereign Navy (`#0A1653`) header block carrying the white BBEX wordmark, invoice number (`BBX-YYYYMM-XXXX`), and three highlight tiles (with the total inverted to Warm Paper `#FFFCFC` and Sovereign Navy ink). Followed by a two-column Warm Paper payer/receiver grid, hairline-only service breakdown table (`<tfoot>` aligned with line amounts), Pix QR (`34mm`) + selectable monospace payload block, and pinned legal footer. Always light-themed using plain hex/rgb values only, never masked by privacy mode.

## Do's and Don'ts

### Do:
- **Do** source all UI colors from the brand-tinted `brand` and `slate` scales in `js/tailwind.config.js` so light surfaces stay anchored on Warm Paper (`#FFFCFC`) and dark surfaces stay anchored on Midnight Ink (`#0C1236`) and Abyss Canvas (`#050A26`).
- **Do** reserve emerald (`#047857` / `#34D399`), amber (`#B45309` / `#FBBF24`), and rose/red (`#BE123C` / `#DC2626` / `#FB7185`) strictly for profit/paid, taxes/pending/buffers, and expenses/overdue/destructive actions.
- **Do** render every UI primary button with Pure White (`#FFFFFF`) text on Ledger Blue (`#3C57A9`) / Ledger Blue Hover (`#4F69BB`) and maintain at least 4.5:1 text contrast across both themes.
- **Do** keep the `56px` height alignment between the sidebar brand header and global topbar, and enforce zero horizontal page overflow at `360px` and `390px` mobile widths.
- **Do** follow the standardized modal anatomy (`40×40px` icon badge + title + one-line subtitle + top-right close button, right-aligned footer actions) and route service-level actions through the card kebab menu.
- **Do** keep the A4 invoice document always light-themed using plain hex/rgb colors, horizontal hairline dividers only, and unmasked values regardless of app theme or privacy mode.

### Don't:
- **Don't** introduce decorative gradients, gamified badges, neon accents, or untinted cool-gray surfaces that break the Private Ledger aesthetic.
- **Don't** hardcode arbitrary hex colors in `index.html` or pair dark text (`#0C1236`) on Ledger Blue (`#3C57A9`) primary buttons.
- **Don't** add a redundant "Fechar" button to modal footers or rely on native browser `title` attributes instead of the custom keyboard-accessible tooltip chip (`bg-slate-800`, `4px` radius).
- **Don't** stack heavy shadows (`shadow-xl` / `shadow-2xl`) onto nested inner cards or expose unmasked `formatCurrency()` calls in reactive UI templates instead of `money()`.
- **Don't** put vertical borders, header background fills, or dark-mode overrides inside `.invoice-doc`, and never leave non-transparent zero-width borders that `html2canvas` could trace into exported PDFs.
