# PhishLens Dashboard & Full-App Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild the PhishLens frontend (`frontend/`) across all 8 routes in the `dashboard-4-v1` design system using Tailwind CSS v4, shadcn/ui Radix primitives, Lucide icons, and Recharts while preserving all PhishLens APIs, invariants, accessibility, and test contracts, and update all relevant documentation.

**Architecture:** Keep the existing Vite 5 + React 18 + React Router v6 + Supabase SPA architecture untouched at the routing and API boundaries. Introduce Tailwind v4 with `dashboard-4-v1`'s `oklch` light/dark tokens (plus WCAG AA semantic risk tokens for `LOW`/`MEDIUM`/`HIGH`), a shared `frontend/src/components/ui/` component library, a floating collapsible `AppShell` (`Sidebar` + `AppHeader` + `Breadcrumb` + `NavUser`), real-data Recharts analytics on `Dashboard`, and consistent `Card`/`Badge`/`Table`/`Dialog` styling across every route.

**Tech Stack:** React 18, TypeScript, Vite 5, React Router v6, Tailwind CSS v4 (`@tailwindcss/vite`), `tw-animate-css`, `radix-ui`, `lucide-react`, `recharts`, `class-variance-authority`, `clsx`, `tailwind-merge`, Vitest, Testing Library, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-07-dashboard-redesign-design.md`

## Global Constraints

- Vite 5 + React 18 + React Router v6 SPA; zero backend Python/API modifications.
- Never present `LOW` risk as "safe"; frame `HIGH` as very likely phishing without implying fine-grained score resolution above 70.
- All Dashboard KPIs and Recharts series compute strictly from `/api/analyses` responses with honest empty states (never hardcode demo chart data).
- Zero emojis in UI, code, comments, docs, or commit messages.
- Preserve all `smoke.spec.ts` `<h1>` headings (`Triage dashboard`, `History`, `Model card`, `How it works`, `Profile`, `Status`, `Sign in` / `Authentication disabled`) and existing Vitest accessible labels/roles (`AppShell.test.tsx`, `Login.test.tsx`, `Model.test.tsx`, `Profile.test.tsx`, `FeatureTable.test.tsx`).
- Include `<meta name="color-scheme" content="light dark">` and `:root` `color-scheme: light dark`, `:focus-visible` outlines, and `prefers-reduced-motion` support.
- Work strictly on branch `feat/dashboard-redesign` (never commit directly to `main`).

## Review Focus

- **Empty & single-day analyses arrays on Dashboard charts:** When `items` is `[]` or all records fall on one day, `buildDailyVolumeSeries` and `buildHighRiskTrend` must return deterministic zero-filled/empty states without `NaN` deltas or Recharts crashes.
- **Zero-count `RiskMixChart` donut:** When all loaded analyses belong to one band or `loadedCount === 0`, `buildRiskMix` must filter zero-share slices cleanly or show an empty state rather than rendering broken 0% arcs.
- **`d` theme shortcut inside inputs/textareas/selects:** Pressing `d` while typing an email/password on `/login` or searching in `/history` must NOT toggle dark/light theme.
- **JSdom missing `ResizeObserver` and `window.matchMedia`:** Recharts `ResponsiveContainer` and `useIsMobile` must work cleanly in Vitest `jsdom` via test setup polyfills.
- **WCAG AA contrast in both light and dark modes:** `scripts/check_contrast.py` must pass on both light and dark token sets after the CSS refactor.

---

### Task 1: Tailwind v4 Foundation, Theme System, Path Alias, and Test Shims

**Files:**
- Modify: `frontend/package.json`
- Modify: `frontend/vite.config.ts`
- Modify: `frontend/tsconfig.json`
- Modify: `frontend/index.html`
- Modify: `frontend/src/main.tsx`
- Modify: `frontend/src/styles.css`
- Modify: `frontend/src/test/setup.ts`
- Create: `frontend/src/lib/utils.ts`
- Create: `frontend/src/lib/theme.tsx`
- Test: `frontend/src/lib/theme.test.tsx`

**Interfaces:**
- Produces: `cn(...inputs: ClassValue[]): string` in `frontend/src/lib/utils.ts`
- Produces: `ThemeProvider`, `useTheme(): { theme: "light" | "dark"; toggleTheme: () => void; setTheme: (t: "light" | "dark") => void }` in `frontend/src/lib/theme.tsx`

- [ ] **Step 1: Write the failing test `frontend/src/lib/theme.test.tsx`**
  - Test that `ThemeProvider` syncs `data-theme` and `.dark` class on `document.documentElement` and persists to `localStorage("phishlens-theme")`.
  - Test that pressing `d` toggles theme when focus is on `document.body`, and does NOT toggle when focus is inside an `<input>`, `<textarea>`, or `<select>`.
- [ ] **Step 2: Run Vitest on `src/lib/theme.test.tsx` to verify it fails**
  - Run: `cd frontend; npx vitest run src/lib/theme.test.tsx`
  - Expected: FAIL (`Cannot find module './theme'`)
- [ ] **Step 3: Install npm dependencies and configure Vite/TS `@/` alias**
  - Run `npm install tailwindcss @tailwindcss/vite tw-animate-css radix-ui lucide-react recharts class-variance-authority clsx tailwind-merge` in `frontend/`.
  - Add `resolve: { alias: { "@": path.resolve(__dirname, "./src") } }` in `frontend/vite.config.ts` and `"baseUrl": ".", "paths": { "@/*": ["./src/*"] }` in `frontend/tsconfig.json`.
- [ ] **Step 4: Implement `frontend/src/lib/utils.ts`, `frontend/src/lib/theme.tsx`, `frontend/src/styles.css`, `frontend/src/main.tsx`, `frontend/src/test/setup.ts`**
  - Define Tailwind v4 `@import "tailwindcss";`, `@import "tw-animate-css";`, `@custom-variant dark (&:is(.dark *));`, `@theme inline { ... }`, `oklch` `:root` / `.dark, [data-theme="dark"]` tokens from `dashboard-4-v1/app/globals.css`, plus semantic WCAG AA `--low`, `--low-bg`, `--medium`, `--medium-bg`, `--high`, `--high-bg`, `--bg`, `--surface`, `--text`, `--muted`, `--accent`, `--on-accent` tokens so both Tailwind utilities and `scripts/check_contrast.py` work seamlessly.
  - Add `ResizeObserver` and `window.matchMedia` stubs to `frontend/src/test/setup.ts`.
  - Sync both `.dark` class and `data-theme="dark"` in `frontend/src/main.tsx` before render.
- [ ] **Step 5: Run `src/lib/theme.test.tsx` and `npm run typecheck`**
  - Run: `cd frontend; npx vitest run src/lib/theme.test.tsx; npm run typecheck`
  - Expected: PASS
- [ ] **Step 6: Commit**
  - `git add frontend/package.json frontend/package-lock.json frontend/vite.config.ts frontend/tsconfig.json frontend/index.html frontend/src/main.tsx frontend/src/styles.css frontend/src/test/setup.ts frontend/src/lib/utils.ts frontend/src/lib/theme.tsx frontend/src/lib/theme.test.tsx`
  - `git commit -m "feat(ui): add Tailwind v4, oklch theme tokens, and path aliases"`

---

### Task 2: Shared UI Primitives & Core Domain Badges

**Files:**
- Create: `frontend/src/hooks/use-mobile.ts`
- Create: `frontend/src/components/ui/button.tsx`
- Create: `frontend/src/components/ui/badge.tsx`
- Create: `frontend/src/components/ui/card.tsx`
- Create: `frontend/src/components/ui/separator.tsx`
- Create: `frontend/src/components/ui/input.tsx`
- Create: `frontend/src/components/ui/skeleton.tsx`
- Create: `frontend/src/components/ui/avatar.tsx`
- Create: `frontend/src/components/ui/breadcrumb.tsx`
- Create: `frontend/src/components/ui/collapsible.tsx`
- Create: `frontend/src/components/ui/dropdown-menu.tsx`
- Create: `frontend/src/components/ui/select.tsx`
- Create: `frontend/src/components/ui/sheet.tsx`
- Create: `frontend/src/components/ui/tooltip.tsx`
- Create: `frontend/src/components/ui/item.tsx`
- Create: `frontend/src/components/ui/kbd.tsx`
- Create: `frontend/src/components/ui/dialog.tsx`
- Create: `frontend/src/components/ui/sidebar.tsx`
- Create: `frontend/src/components/ui/chart.tsx`
- Create: `frontend/src/components/ui/delta.tsx`
- Modify: `frontend/src/components/RiskBadge.tsx`
- Modify: `frontend/src/components/BandBar.tsx`
- Modify: `frontend/src/components/ConfirmDialog.tsx`
- Modify: `frontend/src/components/Toast.tsx`
- Modify: `frontend/src/components/Logo.tsx`
- Test: `frontend/src/components/ui/delta.test.tsx`

**Interfaces:**
- Produces: shadcn/ui primitives under `frontend/src/components/ui/` importing `cn` from `@/lib/utils`.
- Modifies: `RiskBadge({ band, score })`, `BandBar({ score, band })`, `ConfirmProvider`/`useConfirm`, `ToastProvider`/`useToast`, `Logo`.

- [ ] **Step 1: Write test `frontend/src/components/ui/delta.test.tsx`**
  - Verify `<Delta value={8.2}><DeltaIcon /><DeltaValue /></Delta>` renders formatted percentage and positive/negative classes, and `DeltaIcon` without `Delta` throws cleanly.
- [ ] **Step 2: Run test to verify it fails**
  - Run: `cd frontend; npx vitest run src/components/ui/delta.test.tsx`
  - Expected: FAIL
- [ ] **Step 3: Implement `use-mobile.ts` and `components/ui/*` primitives**
  - Port `dashboard-4-v1/components/ui/*`, `delta.tsx`, and `hooks/use-mobile.ts`, adapting imports to `@/lib/utils` and `@/components/ui/*`. Add accessible `Dialog` wrapper (`dialog.tsx`) backed by `radix-ui` Dialog.
  - Ensure `SidebarProvider` stores/reads state consistently and supports controlled/uncontrolled collapse without crashing in tests.
- [ ] **Step 4: Restyle `RiskBadge.tsx`, `BandBar.tsx`, `ConfirmDialog.tsx`, `Toast.tsx`, `Logo.tsx`**
  - Update `RiskBadge` to use crisp pill `Badge` styling with semantic `--low`, `--medium`, `--high` tokens and `LOW`/`MEDIUM`/`HIGH` classes.
  - Update `BandBar` with clean Tailwind styling preserving `role="img"` and `aria-label`.
  - Update `ConfirmDialog` and `Toast` with Tailwind neutral card/overlay styling and `Escape` close support.
- [ ] **Step 5: Run tests and typecheck**
  - Run: `cd frontend; npx vitest run src/components/ui/delta.test.tsx; npm run typecheck`
  - Expected: PASS
- [ ] **Step 6: Commit**
  - `git add frontend/src/hooks/use-mobile.ts frontend/src/components/ui frontend/src/components/RiskBadge.tsx frontend/src/components/BandBar.tsx frontend/src/components/ConfirmDialog.tsx frontend/src/components/Toast.tsx frontend/src/components/Logo.tsx`
  - `git commit -m "feat(ui): add shadcn-style UI primitives and update core badges"`

---

### Task 3: Floating Collapsible `AppShell`, Header, Sidebar, and User Menu

**Files:**
- Create: `frontend/src/components/nav-config.tsx`
- Create: `frontend/src/components/AppSidebar.tsx`
- Create: `frontend/src/components/AppHeader.tsx`
- Create: `frontend/src/components/NavUser.tsx`
- Create: `frontend/src/components/SidebarForwardingCard.tsx`
- Modify: `frontend/src/components/AppShell.tsx`
- Modify: `frontend/src/App.tsx`
- Modify: `frontend/src/components/AppShell.test.tsx`

**Interfaces:**
- Consumes: `SidebarProvider`, `Sidebar`, `SidebarInset`, `Breadcrumb`, `DropdownMenu`, `Avatar`, `Tooltip`, `useSession`, `useForwardingAlias`, `useTheme`, `api.health`.
- Produces: `AppShell` wrapping `<Outlet />` with `<AppSidebar />`, `<AppHeader />`, and `<footer>PhishLens v0.2.0 ...</footer>`.

- [ ] **Step 1: Review and expand `frontend/src/components/AppShell.test.tsx`**
  - Keep all 5 existing assertions (`marks the active route`, `separates the working screens from the reference screens`, `renders sidebar toggle button that collapses and expands sidebar`, `renders theme toggle button and toggles theme`, `updates page title per route and does not steal focus on mount`) and add assertion verifying header breadcrumb renders the active page title (`History` on `/history`).
- [ ] **Step 2: Implement `nav-config.tsx`, `SidebarForwardingCard.tsx`, `AppSidebar.tsx`, `NavUser.tsx`, `AppHeader.tsx`, and refactor `AppShell.tsx` + `App.tsx`**
  - Wrap `App` in `ThemeProvider` and `TooltipProvider`.
  - `AppSidebar` (`variant="floating"`, `collapsible="icon"`): PhishLens brand header (`Logo`), `"Analyse email"` primary CTA button + `"Search history"` outline icon button, `Work` (`Dashboard`, `History`) and `Reference` (`Model`, `How it works`, `Status`) groups inside `<nav role="navigation" aria-label="Primary">` using React Router `NavLink` (`aria-current="page"`), `SidebarForwardingCard` (dismissible/copyable alias widget mirroring `LatestChange`), and footer `Profile` link + explicit collapse/expand button (`aria-label={open ? "Collapse sidebar" : "Expand sidebar"}`) + mobile menu button (`aria-label="Toggle navigation menu"`).
  - `AppHeader`: `SidebarTrigger` (`⌘B` tooltip), vertical `Separator`, `Breadcrumb` (current route title + icon, or `Analysis Report` for `/analyses/:id`), theme toggle (`aria-label` mentioning theme, `aria-pressed`), and `NavUser` dropdown (account email/guest, Profile, How it works, Status, Sign out).
  - Footer: `PhishLens v0.2.0` and `Evidence-verified reasons. Not a replacement for judgement.`
- [ ] **Step 3: Run `AppShell.test.tsx` and typecheck**
  - Run: `cd frontend; npx vitest run src/components/AppShell.test.tsx; npm run typecheck`
  - Expected: PASS (all 6 tests pass)
- [ ] **Step 4: Commit**
  - `git add frontend/src/App.tsx frontend/src/components/AppShell.tsx frontend/src/components/AppSidebar.tsx frontend/src/components/AppHeader.tsx frontend/src/components/NavUser.tsx frontend/src/components/SidebarForwardingCard.tsx frontend/src/components/nav-config.tsx frontend/src/components/AppShell.test.tsx`
  - `git commit -m "feat(ui): rebuild AppShell with floating sidebar, header breadcrumbs, and user menu"`

---

### Task 4: Dashboard Analytics Helpers, Charts, Upload Dropzone, and Dashboard Page

**Files:**
- Create: `frontend/src/lib/analytics.ts`
- Create: `frontend/src/lib/analytics.test.ts`
- Create: `frontend/src/components/dashboard/DashboardStats.tsx`
- Create: `frontend/src/components/dashboard/AnalysesAreaChart.tsx`
- Create: `frontend/src/components/dashboard/HighRiskRateChart.tsx`
- Create: `frontend/src/components/dashboard/RiskMixChart.tsx`
- Create: `frontend/src/components/dashboard/QuickActions.tsx`
- Modify: `frontend/src/components/UploadBox.tsx`
- Modify: `frontend/src/pages/Dashboard.tsx`
- Create: `frontend/src/pages/Dashboard.test.tsx`

**Interfaces:**
- Produces:
  - `buildDailyVolumeSeries(items: AnalysisSummary[], periodDays: 7 | 14 | 30 | 60 | 90, now?: Date): DailyVolumePoint[]`
  - `buildHighRiskTrend(items: AnalysisSummary[], days?: number, now?: Date): DailyRiskPoint[]`
  - `buildRiskMix(items: AnalysisSummary[]): RiskMixSlice[]`

- [ ] **Step 1: Write failing tests `frontend/src/lib/analytics.test.ts` and `frontend/src/pages/Dashboard.test.tsx`**
  - In `analytics.test.ts`: test empty `items` array returns zeroed daily series with exact length `periodDays`, test bucketing across multiple days, test single-day spike, test `buildHighRiskTrend` avoids division-by-zero when a day has 0 emails, and test `buildRiskMix` sums percentages and omits 0-count slices cleanly.
  - In `Dashboard.test.tsx`: mock `api.list` and `api.alias`; verify `<h1>Triage dashboard</h1>`, 4 KPI cards (`Total analyses`, `High risk`, `Medium risk`, `Low risk`), `AnalysesAreaChart` range selector, `RiskMixChart`, `QuickActions`, empty state when 0 items, and recent activity rows when items exist.
- [ ] **Step 2: Run tests to verify they fail**
  - Run: `cd frontend; npx vitest run src/lib/analytics.test.ts src/pages/Dashboard.test.tsx`
  - Expected: FAIL
- [ ] **Step 3: Implement `frontend/src/lib/analytics.ts`, `UploadBox.tsx`, and `components/dashboard/*`**
  - Implement pure date-bucketing helpers handling `created_at` strings (with or without `Z` suffix).
  - Restyle `UploadBox.tsx` with `Card`, Lucide `UploadIcon`, format `Badge`s (`.EML`, `RFC-822`, `.TXT`, `MAX 10 MB`), accessible file `<label for>` + `<input>`, and 4 quick-test demo buttons.
  - Implement `DashboardStats`, `AnalysesAreaChart` (Recharts `AreaChart` + `Select` for `7/14/30/60/90` days), `HighRiskRateChart` (Recharts `LineChart`), `RiskMixChart` (Recharts `PieChart` donut with `LabelList` + `ChartLegend`, honest calibration note on `LOW`), and `QuickActions` (`ItemGroup` linking to `#upload-triage`, `/history?band=HIGH`, `/model`, `/profile`).
- [ ] **Step 4: Refactor `frontend/src/pages/Dashboard.tsx`**
  - Compose header (`<h1>Triage dashboard</h1>` + `Refresh`), Forwarding bar, `UploadBox` (`id="upload-triage"`), 4-column bento grid (`DashboardStats`, `AnalysesAreaChart`, `HighRiskRateChart`, `RiskMixChart`, `QuickActions`), and Recent Activity card.
- [ ] **Step 5: Run tests and typecheck**
  - Run: `cd frontend; npx vitest run src/lib/analytics.test.ts src/pages/Dashboard.test.tsx; npm run typecheck`
  - Expected: PASS
- [ ] **Step 6: Commit**
  - `git add frontend/src/lib/analytics.ts frontend/src/lib/analytics.test.ts frontend/src/components/dashboard frontend/src/components/UploadBox.tsx frontend/src/pages/Dashboard.tsx frontend/src/pages/Dashboard.test.tsx`
  - `git commit -m "feat(ui): build dashboard bento grid, Recharts analytics, and upload card"`

---

### Task 5: History & Analysis Detail Pages

**Files:**
- Modify: `frontend/src/pages/History.tsx`
- Modify: `frontend/src/pages/AnalysisDetail.tsx`
- Modify: `frontend/src/components/ReasonCard.tsx`
- Modify: `frontend/src/components/EvidencePanel.tsx`
- Modify: `frontend/src/components/FeatureTable.tsx`
- Create: `frontend/src/pages/History.test.tsx`

- [ ] **Step 1: Write `frontend/src/pages/History.test.tsx`**
  - Verify `<h1>History</h1>`, `?band=HIGH` query param initializes the active `High` filter pill (`aria-pressed="true"`), search filters rows, and clear filters resets state.
- [ ] **Step 2: Run test to verify it fails**
  - Run: `cd frontend; npx vitest run src/pages/History.test.tsx`
  - Expected: FAIL (`?band=HIGH` not yet initialized)
- [ ] **Step 3: Restyle `History.tsx`, `AnalysisDetail.tsx`, `ReasonCard.tsx`, `EvidencePanel.tsx`, and `FeatureTable.tsx`**
  - `History.tsx`: Read initial `band` from `useSearchParams()`, use `Card` toolbar with `Input`, `Button` filter group (`aria-pressed`), native accessible `<select>` controls styled to match `SelectTrigger`, clean analysis list cards, and pagination.
  - `AnalysisDetail.tsx`: Verdict `Card` with semantic top/left accent + `RiskBadge` + `BandBar` + metadata grid + Copy Summary button; `ReasonCard`s with rank badge, group `Badge`, `Verified` badge, contribution; `EvidencePanel` 2-column cards; on-demand SHAP `FeatureTable` card; Raw headers table card; accessible `Dialog` for delete confirmation (focus management + `Escape`). Keep `LOW` -> `"Minor signals noticed"`, `MEDIUM`/`HIGH` -> `"Why this message looks suspicious"`, and honest calibration note.
- [ ] **Step 4: Run `History.test.tsx`, `FeatureTable.test.tsx`, and typecheck**
  - Run: `cd frontend; npx vitest run src/pages/History.test.tsx src/components/FeatureTable.test.tsx; npm run typecheck`
  - Expected: PASS
- [ ] **Step 5: Commit**
  - `git add frontend/src/pages/History.tsx frontend/src/pages/History.test.tsx frontend/src/pages/AnalysisDetail.tsx frontend/src/components/ReasonCard.tsx frontend/src/components/EvidencePanel.tsx frontend/src/components/FeatureTable.tsx`
  - `git commit -m "feat(ui): restyle History and AnalysisDetail with Card, Table, and Dialog primitives"`

---

### Task 6: Model Card, How It Works, Profile, Status, Login, and NotFound Pages

**Files:**
- Modify: `frontend/src/pages/Model.tsx`
- Modify: `frontend/src/pages/HowItWorks.tsx`
- Modify: `frontend/src/pages/Profile.tsx`
- Modify: `frontend/src/pages/Status.tsx`
- Modify: `frontend/src/pages/Login.tsx`
- Modify: `frontend/src/pages/NotFound.tsx`
- Remove unused legacy stylesheets if completely superseded (`frontend/src/styles/shell.css`, `frontend/src/styles/report.css`, `frontend/src/styles/status.css`)

- [ ] **Step 1: Restyle `Model.tsx`, `HowItWorks.tsx`, `Profile.tsx`, `Status.tsx`, `Login.tsx`, `NotFound.tsx`**
  - `Model.tsx`: Keep `<h1>Model card</h1>`, two-column `Card` layout, 3 threshold `Card`s (`LOW (0 - 29)` / `MEDIUM (30 - 69)` / `HIGH (70 - 100)`), synthetic vs real-corpus limitations, training metrics & out-of-sample tables, and full-width multi-model comparison table (`is-selected-row` highlight).
  - `HowItWorks.tsx`: Keep `<h1>How it works</h1>`, 6 numbered step `Card`s (`01`–`06`), 6 feature-group `Card`s, and evidence-verification callout `Card`.
  - `Profile.tsx`: Keep `<h1>Profile</h1>`, Account `Card`, Forwarding address `Card` (verified / unverified `role="region"` / guest / unconfigured), Data handling `Card` (`role="region"`), and Trusted sender baseline `Card` with `UploadBox`.
  - `Status.tsx`: Keep `<h1>Status</h1>`, operational status banner `Card`, 2-column `API Service` & `Classifier Model` cards, and `Training metrics` table card.
  - `Login.tsx`: Two-column neutral layout with PhishLens capabilities card on the left, clean `Card` auth form on the right (`Analyst sign in` / `Create an account`, `<label for>` + `autoComplete`, password visibility button `Show password` / `Hide password`, Google & Guest buttons, and dismissible `Forwarding inbox` notice).
  - `NotFound.tsx`: Centered `Card` with `404`, `<h1>Page not found</h1>`, and `Back to dashboard` `Button`.
  - Delete obsolete `shell.css`, `report.css`, `status.css` once no file imports them.
- [ ] **Step 2: Run full frontend test suite + TypeScript + production Vite build**
  - Run: `cd frontend; npm test; npm run build`
  - Expected: PASS (all existing + new Vitest suites green; `tsc --noEmit && vite build` succeeds)
- [ ] **Step 3: Commit**
  - `git add frontend/src`
  - `git commit -m "feat(ui): restyle Model, HowItWorks, Profile, Status, Login, and NotFound pages"`

---

### Task 7: Documentation Updates, Contrast Check, Full Verification, and Graphify Update

**Files:**
- Modify: `scripts/check_contrast.py` (if needed for Tailwind v4 CSS structure)
- Modify: `README.md`
- Modify: `docs/04-architecture.md`
- Modify: `docs/06-frontend-design.md`
- Modify: `docs/13-testing-and-evaluation.md`
- Modify: `docs/FILE_INVENTORY.md`
- Modify: `docs/SUMMARY.md`
- Modify: `docs/frontend_refinement_report.md`
- Modify: `AGENTS.md` (only if frontend test count or stack notes changed)

- [ ] **Step 1: Update `scripts/check_contrast.py` if needed and run it**
  - Run: `backend\.venv\Scripts\python.exe scripts/check_contrast.py`
  - Expected: `All checked pairs meet WCAG AA.` (exit code 0)
- [ ] **Step 2: Update all relevant documentation**
  - `README.md`: update frontend summary & verified test counts.
  - `docs/06-frontend-design.md`: document the `dashboard-4-v1` redesign (Tailwind CSS v4, `oklch` neutral light/dark tokens + semantic risk tokens, `AppSidebar` + `AppHeader` + `NavUser`, Dashboard Recharts analytics & Quick Actions, updated routes/components).
  - `docs/04-architecture.md`: update Web UI stack summary (`React 18, TypeScript, Tailwind CSS v4, Radix UI, Recharts`).
  - `docs/13-testing-and-evaluation.md` & `docs/SUMMARY.md` & `AGENTS.md`: update observed frontend test counts and UI summary honestly.
  - `docs/FILE_INVENTORY.md`: reflect newly added `frontend/src/components/ui/*`, `frontend/src/components/dashboard/*`, `frontend/src/lib/*`, `frontend/src/hooks/use-mobile.ts`, and removal of legacy `src/styles/*.css`.
  - `docs/frontend_refinement_report.md`: append a dated entry recording the `dashboard-4-v1` visual system redesign.
- [ ] **Step 3: Full verification checklist**
  - Run `cd backend; .\.venv\Scripts\python.exe -m pytest -q`
  - Run `cd frontend; npm test; npm run build`
  - Boot backend (`uvicorn app.main:app --port 8000`) and run Playwright (`cd frontend; npm run test:e2e`) plus check `GET /api/health` (`model_loaded: true`) and upload a sample `.eml` via API/browser check, then stop all background servers.
  - Run `graphify update .` (or `backend\.venv\Scripts\python.exe` if graphify CLI is on PATH — verify `graphify` command availability) to keep `graphify-out/` current.
- [ ] **Step 4: Commit & push `feat/dashboard-redesign`**
  - `git status` clean of untracked `.tmp/` artifacts.
  - Commit docs & verification updates, push `feat/dashboard-redesign` to `origin`.
