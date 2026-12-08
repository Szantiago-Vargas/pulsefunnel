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

Install dependencies, apply the migrations, and seed an example campaign:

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
<http://localhost:3000/dashboard>. The seeded example campaign is available at
<http://localhost:3000/c/ejemplo>.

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
| `npm run db:seed`       | Seed the example campaign                   |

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

The production build does not require a database connection: the Drizzle
client is created lazily on the first query and every database-backed page
and route is rendered on demand.
