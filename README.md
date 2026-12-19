# Glam

Glam connects people with hairdressers, barbers, manicurists and makeup artists, for appointments at home or at the professional's location.

It started as my final project (TCC) for the IT technical course at Colégio Nossa Senhora de Lourdes (August to December 2024), built with HTML, CSS, JavaScript and Bootstrap. In December 2026 I rebuilt the whole front end in TypeScript, keeping the original look: the dark theme, the gray and gold palette and the Inter typeface.

## Features

- Directory of 40 professionals across four categories, with search, a filter by service location and sorting by rating or price.
- Professional profile with rating, average price, service locations, address and services.
- Booking flow: choose the service, the day on a calendar (past days are disabled), an available time slot and the location. For home appointments, the address is filled in from the Brazilian postal code (ViaCEP), with manual entry when the lookup fails.
- Sign-up with field-level validation (CPF check digits, phone, email and password confirmation, minimum age), login, and an account area with upcoming appointments, history and cancellation.
- Responsive from 320 px, keyboard accessible, with visible focus and labelled fields.

Accounts, sessions and appointments are kept by the app's own API under `/api`: a Hono application that runs as a Vercel Function and stores its data in MySQL (TiDB Cloud, which is MySQL compatible, in production). Passwords are hashed with Argon2id, the session is an HttpOnly cookie whose token is stored only as a SHA-256 hash, and the CPF is checked for validity but never stored. Professionals, ratings and prices are fictional demonstration data.

## Stack

- Vite, React 19, TypeScript (strict) and React Router
- API: Hono, zod and mysql2 on Node.js 22, running as a Vercel Function
- Database: MySQL 8.4 locally (Docker) and TiDB Cloud in production
- Argon2id password hashing (`@node-rs/argon2`)
- Vitest and Testing Library
- ESLint
- Deployed on Vercel

## Run locally

```bash
git clone https://github.com/vitorrampazzi/Glam.git
cd Glam
npm install
npm run dev
```

The front end reads everything from the API, so start the database and the API too, as described in [Backend and database](#backend-and-database).

Quality checks:

```bash
npm run lint
npm run typecheck
npm test
npm run build
npm run test:api
```

## Backend and database

Requirements: Node.js 22 and Docker.

1. Create the local environment file and generate a secret for `APP_SECRET`:

   ```bash
   cp .env.example .env
   node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
   ```

   Paste the generated value into `APP_SECRET` in `.env`. Git ignores `.env`; never put production values in it.

2. Start the local database, MySQL 8.4 on `127.0.0.1:3307` (no password, reachable only from this machine):

   ```bash
   docker compose up -d
   ```

   `docker compose --profile tidb up -d` also starts a local TiDB on `127.0.0.1:4000`, the same engine used in production.

3. Apply the migrations, then start the API and the front end in two terminals:

   ```bash
   npm run db:migrate
   npm run dev:api
   npm run dev
   ```

   The API listens on `http://127.0.0.1:3001` (change it with `API_PORT`) and Vite forwards `/api` to it.

4. The API tests run against a disposable database on the local machine whose name must end in `_teste`, because every run drops and recreates it:

   ```bash
   TEST_DATABASE_URL=mysql://root@127.0.0.1:3307/glam_teste npm run test:api
   TEST_DATABASE_URL=mysql://root@127.0.0.1:4000/glam_teste npm run test:api
   ```

   The second line runs the same tests on TiDB.

Migrations are numbered SQL files in `db/migrations`. They run in order, each one only once, and the runner stops if an applied file changed or disappeared: a change to the database is always a new migration. `0002_demo_catalog.sql` is generated from `src/data` with `npx tsx scripts/generate-catalog-sql.ts`. `npm run db:migrate` only migrates a remote database when you confirm it with `npm run db:migrate -- --confirmar-remoto`. On Vercel the build runs `npm run db:migrate:vercel`, which applies pending migrations in production builds and skips them in preview builds.

## Project structure

| Path | Purpose |
| --- | --- |
| `api/` | Vercel Function entry point: every `/api/*` request goes to the Hono app |
| `server/` | API: configuration, HTTP security, routes, validation and booking rules, database access, the migration runner and the integration tests |
| `db/migrations/` | Numbered SQL migrations: the schema and the demonstration catalog |
| `scripts/` | Generators for the catalog migration and the common password list |
| `src/pages/` | One component per route, each with its own stylesheet |
| `src/components/` | Layout, header, footer, calendar, address fields, cards and icons |
| `src/services/` | Catalog, authentication, bookings and ViaCEP lookup |
| `src/lib/` | Formatting, validation, input masks, calendar and storage helpers |
| `src/data/` | Categories and the demonstration professionals |
| `src/styles/` | Design tokens (the original palette), base styles and shared components |
| `docs/harness/` | Project context, rules, workflow, roles, briefs and delivery reports |

## Credits

Original project team: Vitor Longaretti (UX Writing), Vitor Rampazzi (Coding) and Gabriel Gomes (Web Design).
