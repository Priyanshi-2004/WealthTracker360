# WealthTracker 360 — Build Plan

This is a very large scope (20+ modules, admin panel, AI features, subscriptions, family trees, document vault, tax, reports, notifications). Shipping all of it in one pass would produce shallow, buggy code. I'll build it in focused phases, each one production-quality and usable on its own. You approve/adjust after each phase.

## Tech Choices (locked in)

- **Frontend**: TanStack Start (React 19 + TS + Vite) — the project's stack. TanStack Router (not React Router), TanStack Query, Tailwind v4, shadcn/ui, React Hook Form + Zod, Recharts, Framer Motion.
- **Backend**: Lovable Cloud (Supabase under the hood) — Postgres, Auth (email/password + Google), Storage for the document vault, RLS for role-based access. No separate Node/Express server needed; server logic uses TanStack `createServerFn`.
- **AI features**: Lovable AI Gateway (health score, insights, suggestions).
- **Payments (subscriptions)**: Stripe via Lovable Payments — added in Phase 5, not day one.

## Design Direction

Modern FinTech dashboard: deep navy (`#0B1220`-ish via oklch) + emerald accent, off-white surfaces, subtle glassmorphism on cards, generous spacing, Recharts with custom theming, Framer Motion for page/card transitions. Light + dark mode. Sidebar layout for the app, marketing layout for public pages. All colors as semantic tokens in `src/styles.css` — no hardcoded hex in components.

## Phase 1 — Foundation (this turn, if approved)

1. Design system: navy + emerald palette, glass card utility, chart tokens, typography (Space Grotesk display + Inter body via `<link>` in `__root`), dark mode toggle.
2. Enable Lovable Cloud.
3. Auth: email/password + Google, `/auth`, `/reset-password`, session listener in root, `_authenticated` gate.
4. Core schema + RLS + GRANTs:
   - `profiles`, `user_roles` (`admin` | `family_owner` | `family_member` | `individual`) with `has_role()` security-definer
   - `families`, `family_members`, `family_invites`
   - `accounts` (bank), `investments` (polymorphic with `type` enum: mutual_fund, stock, fd, ppf, nps, bond, gold, crypto, epf), `insurance_policies`, `properties`, `vehicles`, `loans`, `expenses`, `goals`, `documents`, `notifications`
5. Onboarding flow (account type → family setup → goals).
6. App shell: sidebar nav, topbar, responsive, dark mode.
7. Dashboard v1: net worth, assets, liabilities, investments, insurance coverage, cash flow, health score placeholder; asset allocation pie, net worth timeline, monthly expenses.
8. Marketing surface (own routes, own `head()` each): Landing, Features, Pricing, About, Contact, Privacy, Terms.
9. `sitemap.xml` + `robots.txt`.

## Phase 2 — Wealth Modules

Investments (all sub-types with tailored forms), Insurance, Properties, Vehicles, Loans (EMI tracker), Bank Accounts, Expenses (categories + budget), Goals (progress). CRUD + filters + search + CSV/PDF export per module. Recharts analytics per module.

## Phase 3 — Family, Documents, Notifications

Family management (tree view, invites by email, member permissions, relationships, KYC fields), Document Vault (Storage bucket, folders, OCR-lite search on filename/tags, share links), Notification center (renewals, SIP, EMI, FD maturity, goals) with in-app + email via edge trigger.

## Phase 4 — Reports, Tax, AI

Reports (net worth, investment, insurance, family wealth, tax, annual) with PDF/Excel/CSV export. Tax module (80C tracker, capital gains, annual report). AI: health score, expense analysis, investment/goal suggestions, retirement calculator, risk assessment — via Lovable AI Gateway.

## Phase 5 — Subscriptions & Admin

Stripe subscription plans (Free / Premium / Enterprise) with entitlements enforced in RLS + UI. Admin panel: users, subscriptions, revenue, platform analytics, contact queries, system settings.

## Technical Details

- **Roles**: separate `user_roles` table + `has_role(uuid, app_role)` security-definer function; RLS policies use it. No roles on `profiles`.
- **Family scoping**: RLS on wealth tables allows access when `owner_id = auth.uid()` OR (`family_id` is set AND caller is a member of that family with appropriate permission).
- **Server logic**: `createServerFn` + `requireSupabaseAuth` for user-scoped reads/writes that need SSR or aggregation; direct browser Supabase client for simple CRUD.
- **Storage**: private `documents` bucket, RLS by `owner_id` folder prefix.
- **Charts**: Recharts wrapped in a `<Chart>` primitive that reads CSS vars so light/dark just works.
- **Forms**: RHF + Zod schemas colocated with each module.
- **Exports**: client-side CSV; server-side PDF via `@react-pdf/renderer` in a server fn.

## What I need from you

1. **Approve the phased approach** (build Phase 1 now, then iterate). Trying to ship all 20+ modules in one turn will leave everything half-done — phasing gets you a polished, usable app faster.
2. **Confirm Lovable Cloud** as the backend (recommended — Auth, Postgres, Storage, RLS all in one, no separate server to run). If you'd rather run your own Node/Express + MongoDB, we can't host that here; the app would need to call an external API you host elsewhere.
3. **Currency + locale**: INR (₹) + India-centric fields like PAN/Aadhaar are in the spec — confirm that's the default.

Reply "go" (or with tweaks) and I'll build Phase 1.