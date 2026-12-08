# AGENTS.md — PulseFunnel

## Project Overview
**PulseFunnel** is a full-stack web application for creating lead-capture landing pages, running server-side A/B tests, tracking first-touch UTM campaign attribution, and analyzing conversion funnels with two-proportion z-test statistical significance and a live polling Event Inspector.

## Tech Stack & Standards
- **Framework:** Next.js 15 (App Router) with React 19 and TypeScript (`strict: true`, `noUnusedLocals`, `noUnusedParameters`, zero `any`).
- **UI & Styling:** Tailwind CSS, `shadcn/ui`, Lucide icons, and Recharts for funnel visualizations.
- **Database & ORM:** PostgreSQL (Neon/Supabase compatible, local Docker Compose for development) with Drizzle ORM (`drizzle-kit` for migrations) and Zod for input validation.
- **Testing:** Vitest (unit tests for z-test math, UTM normalization, CSV escaping, and domain logic) and Playwright (end-to-end funnel tests).
- **Deployment Target:** Vercel (serverless-compatible, stateless handlers, standard Web APIs).

## Architecture & Directory Structure
- `src/app/` — App Router pages, layouts, metadata/sitemap, and API route handlers (`/api/campaigns`, `/api/events`, `/api/leads`, `/api/export`, `/api/demo/seed`).
- `src/app/c/[slug]/` — Public campaign landing page route with dynamic OpenGraph and JSON-LD metadata.
- `src/app/dashboard/` — Marketer dashboard (campaign management, UTM builder, funnel analytics with date/UTM filters, z-test significance, and live Event Inspector).
- `src/middleware.ts` — Edge-compatible 50/50 variant assignment and visitor cookie (`pf_vid`, `pf_var_<slug>`) management.
- `src/db/` — Drizzle schema (`schema.ts`), lazy connection (`index.ts`), idempotent demo seed (`demo-seed.ts`, `seed.ts`), and SQL migrations (`drizzle/`).
- `src/lib/` — Pure domain utilities: UTM validator/builder, two-proportion z-test calculator, formula-safe CSV exporter, and Zod schemas.
- `src/components/` — Modular, typed UI components (`ui/`, `dashboard/`, `landing/`, `inspector/`).
- `tests/e2e/` — Playwright end-to-end test suites.

## Database & Attribution Invariants
- **Edge-only cookies:** `src/middleware.ts` assigns `pf_vid` and `pf_var_<slug>` without touching the database. Server Components read cookies and never write them.
- **Server-derived attribution:** `POST /api/events` resolves `campaign_id` and `variant_key` from the stored visitor record (`pf_vid`), ignoring client-supplied variant fields.
- **First-touch UTMs:** `utm_source`, `utm_medium`, and `utm_campaign` are persisted on visitor creation and never overwritten.
- **Deduplication:** `page_view` is recorded at most once per visitor per campaign every 30 minutes. Duplicate lead emails for the same campaign return `200 OK` without creating duplicate leads or `form_submit` events.
- **Active-only public routes:** Campaigns not in `active` status return `404` and record no visitors or events.
- **SQL-level aggregation:** Dashboard metrics, date/UTM filters, and statistical significance inputs are computed via SQL aggregate queries (`COUNT`, `GROUP BY`, `WHERE`), never by loading raw rows into memory.
- **Privacy first:** Never store IP addresses, user-agent fingerprints, or PII beyond the voluntary lead email. Never expose `visitor_token` in API responses.

## Build & Runtime Requirements
- `npm run build` must pass with the database turned off.
- Database-backed pages and GET route handlers export `const dynamic = 'force-dynamic'` and never use `generateStaticParams` for campaign routes.
- `src/db/index.ts` initializes the database client lazily on first query without throwing at module import time.

## Engineering & Git Workflow
1. **Strict TypeScript & Validation:** Zero `any`, zero `@ts-ignore`. Validate all API bodies and query parameters with Zod.
2. **UI & Code Language:** Visible UI copy is in Spanish; code, identifiers, comments (explaining *why*, never *what*), tests, and documentation are in English.
3. **Atomic Commits:** Keep commits small, focused, and descriptive — one logical change per commit after passing verification gates.
4. **Verification Gates:** Before committing any change, verify:
   - `npm run typecheck`
   - `npm run lint`
   - `npm run test`
   - `npm run build`
