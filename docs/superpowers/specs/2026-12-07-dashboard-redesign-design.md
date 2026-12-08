# PhishLens Dashboard & Full-App Redesign (`dashboard-4-v1` System)

Date: 2026-12-07
Status: Approved by owner in conversation ("proceed, and update all the docs relevently")
Branch: `feat/dashboard-redesign`

## Intent

Rebuild the PhishLens frontend (`frontend/`) in the visual language and layout architecture of `C:\Users\yashw\Downloads\dashboard-4-v1`: a floating collapsible sidebar shell, top header with sidebar trigger, breadcrumbs, and user menu, neutral `oklch` light/dark surfaces, Geist sans/mono typography, 4-card KPI strip, Recharts visualizations, and a quick-actions panel — applied consistently across every PhishLens route.

## Goals

- Adopt the `dashboard-4-v1` design system (Tailwind CSS v4, `oklch` neutral light/dark palette, `Card`, `Badge`, `Button`, `Table`, `Select`, `DropdownMenu`, `Dialog`, `Sheet`, `Tooltip`, `Breadcrumb`, `Sidebar`, `Item`, Lucide icons, and Recharts) inside the existing Vite 5 + React 18 + TypeScript + React Router v6 app.
- Restyle **all 8 routes** (`/`, `/history`, `/analyses/:id`, `/model`, `/how-it-works`, `/profile`, `/status`, `/login`, plus `NotFound`) so the entire console shares one cohesive UI.
- Upgrade the Dashboard (`/`) with the `dashboard-4-v1` layout: 4 KPI cards, a range-selectable Recharts AreaChart of analyses over time, a Recharts LineChart of High-risk rate trend, a Recharts DonutChart of risk-band mix, a Quick Actions card, the email upload dropzone, forwarding alias banner, and recent analyses list.
- Preserve every existing PhishLens invariant, API contract, Supabase auth flow, accessibility requirement, and test contract.

## Non-goals

- **No Next.js migration.** `dashboard-4-v1` is a Next.js 16 demo template; PhishLens stays on Vite 5 + React 18 + React Router v6 so the `/api` dev proxy, Supabase client auth, Vercel deployment, Vitest suite, and Playwright E2E suite keep working without churn.
- **No backend API changes.** All charts and KPIs compute client-side from existing `/api/analyses`, `/api/model`, `/api/health`, `/api/me/alias`, and `/api/forwarding` responses.
- **No fabricated telemetry.** Unlike `dashboard-4-v1`'s static commerce demo arrays, PhishLens charts render strictly from real returned analyses (with honest empty states when zero analyses exist).

## Anti-goals & Invariants

- Never present the `LOW` band as "safe" (calibration caveats in `AGENTS.md` apply); label bands accurately (`LOW`, `MEDIUM`, `HIGH`, with `HIGH` framed as "very likely phishing" rather than a fine-grained score distinction).
- Keep attachments metadata-only, evidence-verified reasons gated, and forwarding alias confirmation fail-closed.
- Zero emojis anywhere in UI, code, comments, or commit messages.
- Preserve accessibility: `color-scheme: light dark`, `:focus-visible` rings, keyboard navigation (`Cmd/Ctrl+B` sidebar toggle, `d` theme hotkey guarded against typing targets, `Escape` closing dialogs/drawers), semantic headings (`<h1>` text matched by `frontend/e2e/smoke.spec.ts`), and native `<label for>` / `aria-label` associations.

## Approaches considered

- **Option A — Full-app restyle on Vite + Tailwind v4 + shadcn primitives + Recharts (chosen).** Keeps Vite/React Router/Supabase intact while bringing in Tailwind v4, `radix-ui`, `lucide-react`, `recharts`, `class-variance-authority`, `clsx`, `tailwind-merge`, and `tw-animate-css`. Gives every screen one unified `dashboard-4-v1` design system.
- **Option B — Shell + Dashboard only (rejected).** Leaves `/history`, `/analyses/:id`, `/model`, `/how-it-works`, `/profile`, `/status`, and `/login` in the old warm-stone custom CSS alongside the new neutral dashboard.
- **Option C — Rewrite onto Next.js 16 (rejected).** Breaks the existing Vite proxy, Vercel SPA config, and test runners with zero user benefit.

## Design

### 1. Styling, Tokens & Fonts

- Install Tailwind CSS v4 (`tailwindcss`, `@tailwindcss/vite`) and `tw-animate-css`, plus UI dependencies (`radix-ui`, `lucide-react`, `recharts`, `class-variance-authority`, `clsx`, `tailwind-merge`, `@fontsource-variable/geist`, `@fontsource-variable/geist-mono` — or Google Fonts link with local system fallback if fontsource adds friction; bundler-hosted `@fontsource` works offline and in tests).
- Configure `@/` path alias in `frontend/tsconfig.json` and `frontend/vite.config.ts`.
- Define the `dashboard-4-v1` `oklch` neutral tokens (`--background`, `--foreground`, `--card`, `--popover`, `--primary`, `--secondary`, `--muted`, `--accent`, `--destructive`, `--border`, `--input`, `--ring`, `--sidebar*`, `--chart-1..5`, `--radius`) for both `:root` (light) and `.dark` / `[data-theme="dark"]` (dark).
- Add semantic risk tokens alongside the neutral theme for PhishLens triage indicators:
  - `--risk-low` / `--risk-low-bg` (emerald/green, high contrast in both modes)
  - `--risk-medium` / `--risk-medium-bg` (amber)
  - `--risk-high` / `--risk-high-bg` (red/rose)
- Support dark mode via `.dark` class + `data-theme="dark"` attribute on `<html>`, `localStorage("phishlens-theme")`, `prefers-color-scheme`, and both the sidebar/header toggle and the `d` shortcut (ignored when focus is inside inputs/textareas/selects/contentEditable).

### 2. Shared UI Primitives (`frontend/src/components/ui/`)

Port the `dashboard-4-v1` shadcn primitives cleanly adapted for Vite + React Router (`Link` / `NavLink` via `asChild` where appropriate):
- `button.tsx`, `badge.tsx`, `card.tsx`, `separator.tsx`, `input.tsx`, `skeleton.tsx`
- `sidebar.tsx` (with `SidebarProvider`, `Sidebar` `variant="floating"` `collapsible="icon"`, `SidebarInset`, mobile `Sheet` drawer, cookie/localStorage persistence, `Cmd/Ctrl+B` shortcut)
- `breadcrumb.tsx`, `dropdown-menu.tsx`, `select.tsx`, `sheet.tsx`, `tooltip.tsx`, `collapsible.tsx`, `avatar.tsx`, `item.tsx`, `kbd.tsx`
- `chart.tsx` (`ChartContainer`, `ChartTooltip`, `ChartTooltipContent`, `ChartLegend`, `ChartLegendContent`)
- `delta.tsx` (`Delta`, `DeltaIcon`, `DeltaValue`)
- `lib/utils.ts` (`cn` using `clsx` + `tailwind-merge`)

### 3. App Shell (`AppShell.tsx`)

Matches `dashboard-4-v1/components/app-shell.tsx`, `app-sidebar.tsx`, and `app-header.tsx`:
- **Floating Collapsible Sidebar**:
  - Header: PhishLens `Logo` + title (`PhishLens`), clickable home link.
  - Primary Action row: `"Analyse email"` primary button (navigates to `/#upload` or focuses the upload dropzone) + Search icon button (navigates to `/history`).
  - Navigation groups (`Work`: `Dashboard` `/`, `History` `/history`; `Reference`: `Model` `/model`, `How it works` `/how-it-works`, `Status` `/status`; `Account`: `Profile` `/profile`). Active item highlighted cleanly; preserves `role="navigation" aria-label="Primary"` and `aria-current="page"`.
  - Footer: Compact dismissible info/forwarding-alias card (mirrors `LatestChange` in `dashboard-4-v1` — shows active forwarding alias with one-click Copy, or link to `/profile` when unverified/guest) + footer links (`Model card`, `System status`, version `PhishLens v0.2.0`).
- **Top Header (`AppHeader`)**:
  - Left: `SidebarTrigger` (with `⌘B` tooltip) + vertical `Separator` + `Breadcrumb` showing the active route title & icon (or `Analysis Report` on `/analyses/:id`).
  - Right: Theme toggle button (`aria-label` mentioning theme, `aria-pressed`) + system health pill/button + vertical `Separator` + `NavUser` avatar dropdown (user email or `Guest`, links to `Profile`, `How it works`, `System status`, and `Sign out`).

### 4. Dashboard (`/`)

Structured on the `dashboard-4-v1` 4-column responsive bento grid (`grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4`):
1. **Top Action / Header row**: Page heading (`Triage dashboard`), subtitle, `Refresh` button, plus compact Forwarding Address bar (when verified/unverified) and the interactive `UploadBox` dropzone (drag-and-drop + 4 quick-test demo `.eml` buttons).
2. **4 KPI Stat Cards** (`Total analyses`, `High risk`, `Medium risk`, `Low risk`): each using `Card` + tabular figures + `Delta` / share vs loaded analyses.
3. **Analyses Activity AreaChart** (`md:col-span-2 lg:col-span-4`): Full-width Recharts `AreaChart` with `7 / 14 / 30 / 60 / 90` days `Select` range picker, bucketing real `items` by calendar day (`created_at`), showing total analyses per day and footer delta/summary. Renders a clean empty message if no analyses exist yet.
4. **High-Risk Rate LineChart** (`md:col-span-2`): Half-width Recharts `LineChart` plotting daily High-risk share (%) over the recent 7-day window (or active buckets), with current High-risk share in the header and link to `/history`.
5. **Risk Mix DonutChart** (`md:col-span-1` or `lg:col-span-2`): Recharts `PieChart` donut showing `HIGH`, `MEDIUM`, `LOW` shares (with `LabelList` percentages and `ChartLegend`), using semantic risk colors.
6. **Quick Actions Card** (`md:col-span-1` or `lg:col-span-2`): `ItemGroup` list mirroring `dashboard-4-v1/components/quick-actions.tsx` (Upload email, Review High-risk cases `/history?band=HIGH`, Inspect Model Card `/model`, Trusted Sender Baseline `/profile`).
7. **Recent Activity Card** (`md:col-span-2 lg:col-span-4`): Clean table/list of the latest 5 analyses with `RiskBadge`, subject, sender, scope badge, timestamp, linking to `/analyses/:id`, and `Open history` button.

### 5. Remaining Pages (Consistent `Card` / `Table` / `Badge` Restyle)

- **History (`/history`)**: Supports URL query param `?band=HIGH|MEDIUM|LOW` (for Quick Actions link), search input, band filter pill buttons (`aria-pressed`), sort `Select`, page size `Select`, clean card/table rows with `RiskBadge`, and pagination.
- **Analysis Detail (`/analyses/:id`)**: Verdict `Card` with `RiskBadge`, `BandBar`, guidance, metadata grid, Copy Summary button; Verified Reasons list (`ReasonCard` with group badge + `Verified` chip + SHAP contribution); `EvidencePanel` (2-column cards for Links, Attachments metadata, Auth SPF/DKIM/DMARC badges, Message preview); on-demand SHAP `FeatureTable`; Raw Headers card; Delete confirmation using accessible `Dialog`/`AlertDialog`.
- **Model Card (`/model`)**: `<h1>Model card</h1>`, two-column grid (`Active model` identity + `Threshold` cards + `Limitations` list on left; `Training metrics` + `Out-of-sample` table on right), plus full-width `Multi-model comparison (70/10/20 group split)` card with all 5 candidates + ensemble row + McNemar p-value.
- **How It Works (`/how-it-works`)**: `<h1>How it works</h1>`, 6 numbered pipeline step cards (`01`–`06`), 6 feature group cards, and evidence-verification callout card.
- **Profile (`/profile`)**: `<h1>Profile</h1>`, Account card (session/sign-out), Forwarding address card (verified/unverified/guest/unconfigured), Data handling card (`role="region"`), Trusted sender baseline card with `UploadBox`.
- **Status (`/status`)**: `<h1>Status</h1>`, operational status banner, 2-column `API Service` & `Classifier Model` cards, and `Training metrics` table card.
- **Login (`/login`)**: Two-column clean neutral layout matching `dashboard-4-v1` (left PhishLens value-prop panel, right sign-in / create-account `Card` with password reveal toggle, Google OAuth, Guest sign-in, and dismissible forwarding inbox notice). All existing `Login.test.tsx` selectors preserved.

### 6. Testing & Documentation

- Add `ResizeObserver` and `window.matchMedia` mocks to `frontend/src/test/setup.ts` for Recharts and `useIsMobile`.
- Update/expand unit tests (`AppShell.test.tsx`, `Model.test.tsx`, `Login.test.tsx`, `Profile.test.tsx`, plus a new `Dashboard.test.tsx` covering KPI cards, charts, empty state, and upload flow).
- Run `npm test`, `npm run build`, and `backend` pytest; update `docs/03-architecture.md` (or relevant frontend/docs pages) and `README.md` if stack dependencies change.

## Left to the builder

- Exact Tailwind utility classes, spacing, and responsive breakpoints per component.
- Exact `vitest` mock setup for Recharts `ResponsiveContainer` dimensions in jsdom.
- Whether `docs/FILE_INVENTORY.md` needs updating for newly added `frontend/src/components/ui/` files.
