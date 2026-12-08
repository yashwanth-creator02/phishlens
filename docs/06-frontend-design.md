# 06 - Frontend design

React 18 + TypeScript + Vite 5; `react-router-dom`; Tailwind CSS v4 (`@tailwindcss/vite`, `tw-animate-css`); Radix UI (`radix-ui`); `lucide-react`; `recharts`; optional `@supabase/supabase-js`. Source: `frontend/src/`. Builds with `npm run build` (`tsc --noEmit && vite build`).

## Design system & shell (`dashboard-4-v1` layout)

- **Tokens & typography (`frontend/src/styles.css`):** Neutral `oklch` light and dark color system with `@fontsource-variable/geist` sans and `@fontsource-variable/geist-mono` monospace typography, `color-scheme: light dark`, and WCAG AA semantic risk tokens (`--low`, `--medium`, `--high` and translucent backgrounds verified by `scripts/check_contrast.py`).
- **Theme switching (`frontend/src/lib/theme.tsx`):** Syncs `.dark` and `data-theme="dark"` on `<html>`, persists to `localStorage("phishlens-theme")`, and supports both the header theme button and the `d` keyboard shortcut (ignored while typing inside inputs, textareas, selects, or `contentEditable` elements).
- **Floating collapsible shell (`frontend/src/components/AppShell.tsx`):**
  - `AppSidebar`: Floating collapsible sidebar (`Cmd/Ctrl+B`), brand mark (`Logo`), primary `"Analyse email"` action + `"Search history"` shortcut, `Work` (`Dashboard`, `History`) and `Reference` (`Model`, `How it works`, `Status`) groups inside `<nav role="navigation" aria-label="Primary">`, a dismissible `SidebarForwardingCard` widget in the footer, and the `Profile` link. Collapses into an icon rail on desktop and a `Sheet` drawer on mobile.
  - `AppHeader`: Mobile menu button, desktop `SidebarTrigger` (`Ctrl+B` tooltip), route `Breadcrumb`, theme toggle, and `NavUser` avatar dropdown menu.

## Screens

Six top-level screens plus analysis detail and login, each with one clear job:

| Route | File | Shows |
|---|---|---|
| `/` | `pages/Dashboard.tsx` | Forwarding alias banner, drag-and-drop `UploadBox` (with 4 sample `.eml` quick tests), 4 KPI cards (`Total analyses`, `High risk`, `Medium risk`, `Low risk`), real-data Recharts analytics (`AnalysesAreaChart` with 7-90 day selector, `HighRiskRateChart` 7-day trend, `RiskMixChart` donut), `QuickActions` card, and 5 most recent analyses |
| `/history` | `pages/History.tsx` | Full record list: search, `?band=` URL query initialization and band filter buttons, sort, page size, pagination |
| `/analyses/:id` | `pages/AnalysisDetail.tsx` | Verdict card with `RiskBadge`, `BandBar`, guidance, **reasons** (`ReasonCard` tagged by evidence group + `Verified` badge), inline-forward notice, sender-history note, `EvidencePanel` (links with shown-vs-real text, attachment metadata, SPF/DKIM/DMARC auth badges, message preview), on-demand SHAP `FeatureTable`, raw headers, `Dialog` delete confirmation |
| `/model` | `pages/Model.tsx` | Active model card, band thresholds, training metrics, out-of-sample metrics, five-candidate + ensemble comparison table, limitations |
| `/how-it-works` | `pages/HowItWorks.tsx` | Six pipeline step cards (`01`-`06`), six feature-group cards, evidence-verification explanation |
| `/profile` | `pages/Profile.tsx` | Signed-in identity, verification-gated forwarding alias, data-handling notice, trusted-sender baseline upload, sign out |
| `/status` | `pages/Status.tsx` | API health banner, service & classifier cards, training metrics table |
| `/login` | `pages/Login.tsx` | Two-column layout: capabilities overview + sign-in / create-account card (email/password, Google OAuth, Guest session) + dismissible forwarding notice |

## Important UI contracts

- `api/client.ts` wraps `fetch`, attaching `Authorization: Bearer <Supabase access token>` when Supabase is configured. In dev, Vite proxies `/api` to `:8000`; in Docker nginx does.
- `auth.tsx` and `pages/Login.tsx` preserve the requested in-app route across sign-in (`state.from` or `?next=`, plus `sessionStorage` across the Google OAuth origin redirect so `redirectTo` remains `window.location.origin`), validated strictly by `safeRedirectPath()` to block external, protocol-relative, backslash, control-character, and `/login` redirect loops.
- Dashboard charts compute strictly from real `/api/analyses` records (`src/lib/analytics.ts`) with honest empty states when zero analyses exist.
- `LOW` results are titled "Minor signals noticed" and never presented as "safe"; `HIGH` results state that scores above 70 saturate on strong signals (`very likely phishing`).
- `MEDIUM`/`HIGH` results are titled "Why this message looks suspicious", and the footer reminds the user that evidence-verified reasons do not replace judgement.
- Note on screenshots: `docs/screenshots/` holds earlier v0.2 captures from before the `dashboard-4-v1` redesign; regenerate them against a running instance when updating the submission deck.

## History of UI work

- **v0.1 UI polish:** History search/band filtering, responsive layout, WCAG AA contrast check (`scripts/check_contrast.py`), honest stat capping notes, `role="status"` loaders, keyboard focus rings.
- **v0.2 screen split:** Six top-level routes separated into Work vs Reference groups, `aria-current="page"`, Profile owning account/alias/baseline, unified page headers.
- **2026-12-07 `dashboard-4-v1` redesign:** Migrated to Tailwind CSS v4 + `oklch` light/dark theme + shadcn-style Radix primitives (`frontend/src/components/ui/`), floating collapsible `AppSidebar` + `AppHeader` with breadcrumbs & `NavUser`, real-data Recharts analytics bento grid (`AnalysesAreaChart`, `HighRiskRateChart`, `RiskMixChart`, `QuickActions`), and consistent `Card` / `Badge` / `Dialog` styling across all 8 routes.
