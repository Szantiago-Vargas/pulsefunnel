# PulseFunnel

PulseFunnel creates lead-capture landing pages, runs server-side A/B tests,
tracks UTM campaign attribution, and analyzes conversion funnels with
statistical significance and a live event inspector.

## Tech stack

- Next.js 15 (App Router), React 19, and TypeScript in strict mode
- Tailwind CSS, shadcn/ui (Radix-based) components, Lucide icons, Recharts
- PostgreSQL accessed through Drizzle ORM; Zod validates every boundary
- Vitest for unit tests and Playwright for end-to-end tests

## Architecture

- `src/app/` — App Router pages (`/`, `/dashboard`, `/c/[slug]`) and API route
  handlers for campaigns, events, leads, demo seeding, and CSV export.
- `src/app/c/[slug]/` — Public landing page. It records the first-touch
  visitor and a deduplicated `page_view`, then renders the assigned variant.
- `src/middleware.ts` — Edge-only cookie assignment: a persistent visitor
  cookie (`pf_vid`) and a per-campaign variant cookie (`pf_var_<slug>`)
  assigned with a 50/50 split. Middleware never touches the database.
- `src/db/` — Drizzle schema, the lazy database connection, the demo seed
  script, and generated SQL migrations under `drizzle/`.
- `src/lib/` — Pure domain logic: UTM normalization, Zod schemas, dashboard
  filters, the two-proportion z-test, CSV generation, deduplication, and
  rate limiting.
- `src/components/` — Typed UI components (`ui/`), dashboard panels
  (`dashboard/`), the live event inspector (`inspector/`), and landing
  tracking (`landing/`).
- `tests/e2e/` — Playwright end-to-end suite covering the full funnel.

Analytics views stay public and read-only (aggregates, no emails), while
exports, demo-data actions, and campaign mutations require the administrator
session described above.

Dashboard metrics are SQL aggregates (`COUNT` with `GROUP BY`). Date and UTM
filters are applied inside those queries: events join the `visitors` table so
attribution always reflects the visitor's first-touch UTM values. The same
filters drive the funnel chart, the per-variant table, the z-test card, the
UTM breakdown, and CSV exports. Event payloads are sanitized before display
or export, and visitor tokens are never exposed.

The production build runs without a database connection: the Drizzle client
is created lazily on the first query, and every database-backed page and
route handler is rendered on demand (`force-dynamic`).

## Local setup

Start the local PostgreSQL database, configure the environment, install
dependencies, apply migrations, and seed demo data:

```bash
docker compose up -d
cp .env.example .env.local
npm install
npm run db:migrate
npm run db:seed
npm run dev
```

Then open <http://localhost:3000>. The dashboard lives at
<http://localhost:3000/dashboard>, and the seeded demo campaign (240 visitors
unevenly split across variants A/B, plus a smaller paused campaign) is available at
<http://localhost:3000/c/lanzamiento-saas>.

### Environment variables

| Variable                 | Description                                                                 |
| ------------------------ | --------------------------------------------------------------------------- |
| `DATABASE_URL`           | PostgreSQL connection string used by Drizzle at runtime                     |
| `NEXT_PUBLIC_SITE_URL`   | Public origin for canonical URLs, OpenGraph metadata, and the sitemap      |
| `ADMIN_PASSWORD`         | Shared administrator password (signed httpOnly session cookie) gating CSV exports, demo-data actions, and campaign creation/editing; gated routes fail closed with 401 when unset |

## Available scripts

| Script                  | Description                                             |
| ----------------------- | ------------------------------------------------------- |
| `npm run dev`           | Start the development server                            |
| `npm run build`         | Build for production (works with the database turned off) |
| `npm run start`         | Start the production server                             |
| `npm run lint`          | Run ESLint                                              |
| `npm run typecheck`     | Run `tsc --noEmit`                                      |
| `npm run test`          | Run the Vitest unit tests                               |
| `npm run test:e2e`      | Run the Playwright end-to-end suite                     |
| `npm run db:generate`   | Generate SQL migrations from the schema                 |
| `npm run db:migrate`    | Apply migrations to the database                        |
| `npm run db:seed`       | Reset and populate the demo campaigns and traffic       |

## Testing

Unit tests (`npm run test`) cover the UTM builder and normalizer, Zod
schemas (including dashboard filters), the z-test calculator, CSV escaping
and formula-injection protection, event-parameter sanitization, page-view
deduplication, and the rate limiter.

The end-to-end suite (`npm run test:e2e`) exercises the running application
against PostgreSQL: creating and activating a campaign in the dashboard,
building a UTM URL, opening the landing page and checking variant-cookie
persistence across reloads, clicking the CTA, submitting a lead twice to
verify deduplication, then filtering the dashboard by UTM, watching the
event inspector, and downloading a CSV export. Playwright builds and starts
the production server automatically on port 3100. On a fresh machine, install
the browser once with:

```bash
npx playwright install chromium
```

## Tracking and analytics notes

- UTM values are stored on the visitor at first touch and never overwritten.
- `page_view` is recorded at most once per visitor per campaign every
  30 minutes; duplicate lead emails return success without creating a second
  lead or `form_submit` event.
- `POST /api/events` and `POST /api/leads` derive the campaign and variant
  from the stored visitor row, never from the request body.
- The analytics tab compares variants A and B per campaign with a
  two-proportion z-test at 95% confidence; campaigns below 30 visits per
  variant are reported as not having enough data.
- Demo campaigns are flagged with `is_sample` in the database and badged as
  sample data in the dashboard; the gated reset action deletes only flagged
  campaigns. Seeded traffic is deterministic, spread over 30 days, split
  unevenly across sources, and uses `@example.com` emails.
- The docked event inspector polls `GET /api/events` every 3 seconds and can
  be paused, refreshed manually, and filtered by campaign or event type.
- CSV exports (`GET /api/export`) respect the active date and UTM filters
  and neutralize spreadsheet formula injection.
- Home and campaign pages expose OpenGraph metadata, canonical URLs, and
  JSON-LD structured data; `/sitemap.xml` lists active campaign URLs.
