# PulseFunnel

PulseFunnel is a full-stack web application for creating lead-capture landing
pages, running server-side A/B tests, tracking UTM campaign attribution, and
analyzing conversion funnels.

## Tech stack

- Next.js 15 (App Router) with React 19 and TypeScript in strict mode
- Tailwind CSS with shadcn/ui components, Lucide icons, and Recharts
- PostgreSQL with Drizzle ORM and Zod validation
- Vitest for unit tests

## Local setup

Start the local PostgreSQL database:

```bash
docker compose up -d
```

Copy the environment example and adjust it if needed:

```bash
cp .env.example .env.local
```

Install dependencies, apply the migrations, and seed the demo dataset:

```bash
npm install
npm run db:migrate
npm run db:seed
```

Run the development server:

```bash
npm run dev
```

Then open <http://localhost:3000> and go to the dashboard at
<http://localhost:3000/dashboard>. The seeded demo campaign is available at
<http://localhost:3000/c/lanzamiento-saas>, with a second paused campaign at
<http://localhost:3000/c/webinar-gratuito> for comparison.

## Available scripts

| Script                  | Description                                 |
| ----------------------- | ------------------------------------------- |
| `npm run dev`           | Start the development server                |
| `npm run build`         | Build the application for production        |
| `npm run start`         | Start the production server                 |
| `npm run lint`          | Run ESLint                                  |
| `npm run typecheck`     | Run `tsc --noEmit`                          |
| `npm run test`          | Run the Vitest unit tests                   |
| `npm run db:generate`   | Generate SQL migrations from the schema     |
| `npm run db:migrate`    | Apply migrations to the database            |
| `npm run db:seed`       | Seed the demo campaigns and traffic         |

## How tracking works

- Edge middleware assigns a persistent visitor cookie (`pf_vid`) and a
  per-campaign variant cookie (`pf_var_<slug>`) with a 50/50 A/B split.
- The public landing page records the visitor on first touch, including the
  UTM values from the URL, and records a `page_view` at most once every
  30 minutes per visitor.
- CTA clicks are sent to `POST /api/events`, which derives the campaign and
  variant from the stored visitor row. Lead submissions go to
  `POST /api/leads` and create a single `form_submit` event per email and
  campaign.
- The dashboard reads SQL aggregates (`COUNT` with `GROUP BY`) to show the
  funnel and per-variant conversion rates.

## Statistical significance

The analytics tab includes a two-proportion z-test card comparing the global
conversion rate of variant A against variant B at a 95% confidence level. It
shows the p-value (two-tailed), z-score, and relative uplift, and only
declares a winner when `p < 0.05` with at least 30 visits per variant.

## Live event inspector

A docked, collapsible inspector polls `GET /api/events` every 3 seconds so new
events appear without refreshing the page. It supports pausing the live feed,
manual refresh, filtering by event type or campaign, and shows sanitized JSON
parameters with relative and exact timestamps. Visitor tokens are never
exposed by the API.

## Demo data

`npm run db:seed` and the dashboard's "Cargar datos de ejemplo" button (backed
by `POST /api/demo/seed`) both reset and repopulate two demo campaigns: an
active SaaS launch campaign with 240 visitors split A/B and a statistically
significant lift for variant B, plus a smaller paused webinar campaign.
Re-running the seed is safe because demo campaigns are deleted by slug first.

## CSV export

The analytics tab can export a campaign's leads or events as CSV via
`GET /api/export?type=leads|events&campaignId=<uuid>`. The generator escapes
quotes, commas, and newlines and neutralizes spreadsheet formula injection.

## Technical SEO

The home page and campaign landing pages expose OpenGraph metadata, canonical
URLs, and JSON-LD structured data (`WebPage` and `SoftwareApplication`).
Campaign metadata is generated dynamically from the active variant copy, and
`/sitemap.xml` lists the home page plus every active campaign URL, falling
back to just the home page when the database is unreachable.

The production build does not require a database connection: the Drizzle
client is created lazily on the first query and every database-backed page
and route is rendered on demand.
