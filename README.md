# Bracketeer

**A production-grade tournament management platform** — create, run, and follow Single
Elimination and Round Robin tournaments with live brackets, standings, predictions, and
notifications.

🔗 **Live:** [bracketeer-zeta.vercel.app](https://bracketeer-zeta.vercel.app)

Bracketeer began as a C# WinForms + MySQL desktop application built for a university
Fundamentals of Software Engineering course. This repository is a **from-scratch rebuild**:
same core problem (automating tournament scheduling, scoring, brackets, and participant
management), a completely re-architected, production-ready implementation. See
[BLUEPRINT.md](./BLUEPRINT.md) for the full requirements traceability, gap analysis, and
every architectural decision explained.

> Solo project. Originally built with a team for a course; this rebuild and everything in this
> repository is independent, individual work.

---

## Contents

- [Features](#features)
- [Architecture](#architecture)
- [Tech stack & why](#tech-stack--why)
- [Diagrams](#diagrams)
- [Getting started](#getting-started)
- [Environment variables](#environment-variables)
- [Database](#database)
- [Testing](#testing)
- [Deployment](#deployment)
- [Security](#security)
- [Roadmap](#roadmap)
- [Contributing](#contributing)

## Features

| Area | What it does |
|---|---|
| Auth & roles | Email/password auth (Auth.js + bcrypt), three roles: Participant, Organizer, Admin |
| Tournament management | Create/configure Single Elimination or Round Robin tournaments, control registration windows and visibility |
| Participants | Self-registration (with optional organizer approval) or organizer-managed rosters |
| Bracket engine | Standard seeding, automatic bye handling, single-elimination progression, round-robin circle-method scheduling — all unit-tested (`src/lib/bracket-engine`) |
| Match scoring | Organizer enters scores; winner advancement, prediction resolution, and tournament completion happen atomically in one transaction |
| Bracket & standings UI | Live-updating bracket tree and round-robin standings table (points, W/D/L, goal difference) |
| Stats & progress | Participant count, match completion %, progress bar, champion announcement |
| Predictions | Anyone can predict a scheduled match's winner; duplicate prevention enforced at the database level |
| Notifications | System alerts (schedule/start/end) + organizer custom announcements, polling-based near-real-time delivery, auto-expiry |
| Dashboards | Organizer dashboard (their tournaments), participant dashboard (their registrations), public discovery/search page |

Full requirement provenance (original vs. improved vs. new) is in
[BLUEPRINT.md §1-5](./BLUEPRINT.md).

## Architecture

Single Next.js application — Server Components + Route Handlers + Postgres via Prisma. No
microservices, no message bus: the domain is small and cohesive enough that they'd add
operational cost without benefit. See [BLUEPRINT.md §6-8](./BLUEPRINT.md) for the full
reasoning, and [docs/diagrams](./docs/diagrams) for the diagrams.

```
src/
  app/                  # Next.js App Router: pages + API route handlers
    api/                # REST-ish JSON API (tournaments, matches, predictions, notifications…)
    tournaments/         # Public + organizer-facing tournament pages
    (auth)/              # Login / register
  components/            # UI components (design-system primitives in components/ui)
  lib/
    bracket-engine/      # Pure, dependency-free tournament logic (unit tested)
    services/            # Transactional business logic (bracket generation, match scoring)
    authz.ts             # Server-side role/ownership checks
    validation.ts         # Shared Zod schemas (client + server)
  auth.ts                 # Auth.js configuration
  proxy.ts                 # Route protection (Next.js 16's middleware → proxy convention)
prisma/
  schema.prisma            # Database schema
  seed.ts                   # Demo data seed
tests/
  unit/                      # Vitest: bracket engine + service integration tests
docs/diagrams/                # Mermaid source for every diagram referenced below
```

## Tech stack & why

| Layer | Choice | Why (full reasoning in BLUEPRINT.md §6) |
|---|---|---|
| Framework | Next.js 16 (App Router, TypeScript) | One deployable unit for UI + API, server components, file-based routing fits the page structure |
| ORM / DB | Prisma + PostgreSQL | Type-safe queries, portable across any managed Postgres host |
| Auth | Auth.js v5 + bcrypt | Self-hosted, no vendor lock-in, first-class role/session support |
| Styling | Tailwind CSS v4 + Radix primitives | Accessible by default, fast iteration, no runtime CSS-in-JS cost |
| Validation | Zod | One schema shared by client forms and server route handlers |
| Data fetching | SWR polling + occasional revalidation | Matches the original architecture's polling model without needing a paid real-time vendor |
| Testing | Vitest (unit + integration) | Bracket generation is the highest-risk logic in the app; it's the most heavily tested |
| CI/CD | GitHub Actions → Vercel | Zero-config Next.js hosting, PR preview deployments |

## Diagrams

All diagrams are Mermaid source, rendered directly by GitHub:

- [Use Case Diagram](./docs/diagrams/use-case.md)
- [Entity-Relationship Diagram](./docs/diagrams/erd.md)
- [System Architecture](./docs/diagrams/architecture.md)
- [Sequence: match scoring & bracket progression](./docs/diagrams/sequence-match-scoring.md)
- [Activity: tournament lifecycle](./docs/diagrams/activity-tournament-lifecycle.md)
- [Deployment Diagram](./docs/diagrams/deployment.md)

## Getting started

Prerequisites: Node.js 20.9+, Docker (for local Postgres) — or any Postgres instance you
already have.

```bash
git clone <this-repo-url>
cd bracketeer
npm install
cp .env.example .env          # then edit AUTH_SECRET (see below)

docker compose up -d db       # starts local Postgres on the port set in .env
npm run db:migrate            # applies the schema
npm run db:seed               # optional: demo tournament + accounts

npm run dev                   # http://localhost:3000
```

Demo accounts created by `npm run db:seed` (change these before any real deployment):

| Role | Email | Password |
|---|---|---|
| Admin | `admin@bracketeer.local` | `ChangeMe123!` |
| Organizer | `organizer@bracketeer.local` | `Organizer123!` |
| Participant | `jordan.blake@bracketeer.local` (+7 more) | `Password123!` |

## Environment variables

See [`.env.example`](./.env.example) for the full annotated list. The essentials:

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Postgres connection string |
| `AUTH_SECRET` | Auth.js session signing secret — generate with `npx auth secret` |
| `NEXTAUTH_URL` / `NEXT_PUBLIC_APP_URL` | Base URL of the deployment |

## Database

- **Local dev**: `docker-compose.yml` runs Postgres 16 in a container. The default local port
  is `5434` (not 5432) — chosen to avoid clashing with any Postgres already running on your
  machine; change it in both `docker-compose.yml` and `.env` if needed.
- **Migrations**: `npm run db:migrate` (wraps `prisma migrate dev`). `prisma migrate deploy` is
  used in CI/production (no interactive prompts, no schema drift resolution).
- **Production**: this app deliberately does **not** hardcode a specific Postgres vendor —
  point `DATABASE_URL` at any managed Postgres (Neon, Supabase, Railway, RDS, etc.) and run
  `npx prisma migrate deploy` against it before first boot.
- **Studio**: `npm run db:studio` opens Prisma's data browser.

## Testing

```bash
npm test           # Vitest — bracket engine unit tests + service integration tests
npm run typecheck  # tsc --noEmit
npm run lint       # ESLint
```

The integration tests in `tests/unit/services.integration.test.ts` run against a real Postgres
(local docker-compose db, or CI's ephemeral service container) and exercise the full
transactional match-scoring → bracket-progression → tournament-completion flow — not just the
pure bracket-math functions.

**Known gap** (see the production-readiness audit in BLUEPRINT.md): no Playwright/browser-level
e2e suite is included yet. The core user flows (register → login → create tournament → add
participants → generate bracket → score matches → champion declared) were manually verified
end-to-end during development; automating that flow is the top item in the test-coverage
roadmap.

## Deployment

The live deployment ([bracketeer-zeta.vercel.app](https://bracketeer-zeta.vercel.app)) runs on
Vercel with a [Neon](https://neon.tech) Postgres database, provisioned through Vercel's
Marketplace integration. To stand up your own instance:

1. Provision a Postgres database — any host works (Neon, Supabase, Railway, RDS), or use
   Vercel's Marketplace: `vercel install neon` provisions and connects one in a couple of
   commands.
2. Push this repo to GitHub.
3. Import the repo into [Vercel](https://vercel.com/new), set the environment variables from
   `.env.example` (production values — a freshly generated `AUTH_SECRET`, your real
   `DATABASE_URL`, and `NEXTAUTH_URL`/`NEXT_PUBLIC_APP_URL` set to your production domain).
4. Run `npx prisma migrate deploy` against the production database (locally, pointed at prod
   `DATABASE_URL`, or as a one-off Vercel build step).
5. Deploy. GitHub Actions (`.github/workflows/ci.yml`) runs lint/typecheck/tests/build on every
   push and PR — treat a red CI run as a deploy blocker.

Demo accounts (see [Getting started](#getting-started) for credentials) are seeded on the live
deployment too — sign in as the organizer to explore the management dashboard.

## Security

- Passwords hashed with bcrypt (cost 12), never stored or logged in plaintext.
- Every mutating API route re-validates the actor's role and resource ownership server-side
  (`src/lib/authz.ts`) — the client-submitted role is never trusted.
- Predictions have a database-level unique constraint preventing duplicates, not just an
  application-level check (closes a race-condition class of bug).
- Zod validation on every mutating endpoint.
- Session cookies are httpOnly via Auth.js defaults.
- `.env*` is git-ignored; `.env.example` documents every variable without real values.

Found a security issue? Please open a private security advisory on this repository rather than
a public issue.

## Roadmap

Explicitly deferred — see BLUEPRINT.md §5 for why each of these didn't make the v1 cut:

- Double elimination and Swiss tournament formats
- Playwright end-to-end test suite
- Payments / entry fees
- Mobile push notifications (current notifications are in-app + polling-based)
- Team rosters with multiple linked user accounts per participant
- AI-assisted seeding/scheduling recommendations (evaluated, not included — see BLUEPRINT.md §5)

## Contributing

This is currently a solo project without an open contribution process. Issues and forks are
welcome. If you'd like to contribute, please open an issue describing the change before
submitting a PR.

## License

MIT — see [LICENSE](./LICENSE).
