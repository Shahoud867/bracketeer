# Bracketeer — Product & Engineering Blueprint

This document is the single source of truth for how the original **Bracketeer** university
project (C# WinForms + MySQL, FSE course, April 2025) was reinterpreted into a modern,
production-grade, deployable tournament management platform. It exists so every architectural
and product decision below can be traced back to *why*, not just *what*.

Every requirement below is tagged:
- **[ORIGINAL]** — pulled directly from the source PDF/PPTX.
- **[IMPROVED]** — an original requirement, reworked for a real production product.
- **[NEW]** — not in the original material; added because a genuinely usable platform needs it.

---

## 1. Source Material Summary

Source: `Bracketeer — A Dynamic Tournament Management Application` (SRS excerpt, FSE course,
partial PDF — Modules 2.6–2.8, Chapter 3 Use Case Diagram, Chapter 4 Architecture, Chapter 5
screenshot) and the final presentation deck (10 slides). The PDF excerpt available is partial
(pages 6–7, 12–13 of a larger document); this is explicitly noted as an **information gap** —
see §3.

Confirmed from source:
- **Platform**: C# Windows Forms desktop app, .NET Framework, MySQL server, direct client↔DB
  communication (no real API layer) — a two-tier client-server architecture.
- **Roles**: `User` and `Organizer` (Organizer inherits all User use cases).
- **Formats**: Single Elimination, Round Robin.
- **Modules**: Auth (Register/Login), Tournaments (create/view/manage), Participants
  (add/manage), Brackets (generate/manage/view), Match Scores (enter, triggers bracket
  progression), Statistics (participant count, match progress, completion %, progress bar),
  Predictions (predict match winners, duplicate prevention, restrictions by match status),
  Notifications (view/refresh, title/date/type/auto-expiry, system alerts for
  schedule/start/end events; organizer-created custom announcements).
- **NFRs**: SHA-256 password hashing, input validation, "real-time" updates implemented as
  client polling against the central DB.
- **Architectural rationale given**: centralized control, role-based access enforced
  server-side, scalability via stateless clients, security via centralizing critical
  operations, modular server/client development, single source of truth, independent
  maintainability.

## 2. What Carries Forward vs. What Changes

| Original decision | Verdict | Reasoning |
|---|---|---|
| Single Elimination + Round Robin formats | **Kept [ORIGINAL]** | Core product identity; both are well-defined, testable bracket algorithms. |
| User / Organizer roles | **Kept, extended [IMPROVED]** | Adds a third implicit role: **Public/Anonymous visitor** (spectator), since the source explicitly wants "public tournament information" and un-authenticated viewing is standard for tournament platforms. |
| Centralized server as single source of truth | **Kept [ORIGINAL→IMPROVED]** | Still correct — reimplemented as a proper HTTP/REST API + relational DB instead of raw client→MySQL calls (which is a direct security hole: no server-enforced authorization is possible when the client talks straight to the DB). |
| "Real-time via polling" | **Kept, upgraded [IMPROVED]** | Polling was explicitly the original design and is still valid for a v1. We keep interval polling (SWR) for most views and add Server-Sent Events for notifications — no third-party real-time infra/account required, matching the "appropriate engineering simplicity" directive. |
| SHA-256 password hashing | **Replaced [IMPROVED]** | SHA-256 alone (no salt/stretch mentioned) is not an acceptable password KDF today. Replaced with bcrypt (via Auth.js credentials provider), which is the industry baseline for password storage. |
| C# WinForms desktop client | **Replaced [IMPROVED]** | A desktop-only client fails the "publicly deployable, usable by organizers and participants" goal — tournament organizers and spectators expect a web/mobile-reachable product. Replaced with a responsive web app (installable as a PWA), reachable from any device, no install step. |
| MySQL | **Replaced [IMPROVED]** | Postgres chosen instead — richer constraint/enum support, better JSON support for flexible tournament settings, native support across every serious managed host (Neon, Supabase, RDS, Railway), and first-class Prisma support. |
| Direct DB access from client | **Replaced [IMPROVED]** | Split into a proper API layer (Next.js Route Handlers) with server-side authorization checks — closes the biggest security gap in the original architecture. |

## 3. Explicit Gaps in Source Material

The provided PDF is a **partial excerpt** (only 4 pages: two mid-document pages from the
requirements chapter, the use-case diagram page, the architecture page, and one screenshot).
Chapters 1 (introduction/problem statement), most of Chapter 2 (full requirements — modules
2.1–2.5 covering Auth, Tournament, Participant, Bracket, Match modules), the Class Diagram,
Sequence Diagrams, Activity Diagrams, and most implementation screenshots referenced in the
PPTX were **not present** in the material provided. Where this creates ambiguity, this
blueprint fills the gap with a **[NEW]** or **[IMPROVED]** requirement grounded in the
modules that *are* documented (2.6 Statistics, 2.7 Predictions, 2.8 Notifications) and the
use-case diagram (which independently confirms Register/Login/View Tournaments/View
Brackets/Make Prediction/View Notifications/Create Tournament/Manage Brackets/Add
Participants/Create Notification/Enter Match Scores as the full use-case set) — rather than
inventing unrelated functionality.

## 4. Roles & User Journeys

### Public Visitor (unauthenticated) — **[NEW, justified by "public tournament information"]**
Discover tournaments → view a public tournament's bracket/standings/results/champion → sign up
to participate or follow.

### Participant (`User` in original) — **[ORIGINAL, renamed for clarity]**
Register/log in → browse & search tournaments → register for a tournament (self-serve or via
invite code) → view their matches & bracket position → make predictions on other matches →
receive notifications → view stats/progress/champion.

### Organizer — **[ORIGINAL]**
Everything a Participant can do, plus: create/configure a tournament (format, size, rules,
registration window) → manage participants (approve/seed/remove) → generate the bracket →
enter match scores (triggers auto-progression) → post custom announcements → monitor
tournament-wide stats → close out the tournament / confirm champion.

### Admin — **[NEW]**
Platform-level oversight: user/tournament moderation, audit log access. Added because any
publicly deployable platform needs an abuse-handling backstop the original single-tenant
desktop app never needed.

## 5. Feature Set (Prioritized)

**P0 (MVP core, must work end-to-end):** Auth + roles, tournament CRUD, participant
registration/management, Single Elimination + Round Robin bracket generation, match score
entry with auto-progression, bracket visualization, champion announcement, stats/progress bar,
predictions with duplicate prevention, notifications (system + organizer), organizer/participant
dashboards, public tournament pages, search/filter/discovery.

**P1 (strongly improves real-world usability):** Seeding controls, bye handling UI, audit log,
tournament banner/branding, CSV participant import, saved/favorited tournaments.

**P2 (roadmap, out of scope for this build — documented, not implemented):** Double
elimination/Swiss formats, payments/entry fees, live chat, mobile push notifications, team
rosters with sub-accounts, AI-assisted seeding/scheduling recommendations.

AI was evaluated for: bracket seeding suggestions, prediction "confidence" insights, and
auto-generated tournament summaries. Decision: **not included in this build** — none of these
clear the bar of "genuine product value over complexity added" for a v1; noted as a P2/roadmap
candidate, not built as a gimmick.

## 6. Technology Stack & Justification

| Layer | Choice | Why |
|---|---|---|
| Frontend + Backend | **Next.js 15 (App Router, TypeScript)** | One deployable unit (API routes + UI), server components reduce client bundle size, file-based routing matches the app's page-heavy structure (tournament/[id], bracket, dashboard), first-class Vercel deployment. |
| ORM / DB access | **Prisma** | Type-safe queries end-to-end, first-class migration tooling, works against any Postgres host — critical since the user will "connect real hosting later." |
| Database | **PostgreSQL** | Strong relational integrity for a domain that's fundamentally relational (tournaments→matches→participants graph), enums, and portability across every managed Postgres provider. |
| Auth | **Auth.js (NextAuth v5) + bcrypt credentials** | Self-hosted, no vendor lock-in (works with any Postgres via the Prisma adapter), supports the exact Organizer/Participant/Admin role model via a `role` claim on the session/JWT. |
| Styling / UI | **Tailwind CSS + shadcn/ui** | Accessible primitives out of the box (Radix), fast to build a consistent design system, no runtime CSS-in-JS cost. |
| Validation | **Zod**, shared between client forms and server route handlers | Single schema, no drift between client and server validation. |
| Data fetching / near-real-time | **SWR (polling) + Server-Sent Events for notifications** | Matches the original "clients poll server" architecture intentionally, without needing a paid real-time/pub-sub vendor account. |
| Testing | **Vitest** (unit/integration — esp. the bracket engine) **+ Playwright** (critical e2e flows) | Bracket generation is the highest-risk business logic in the whole app; it gets the heaviest test investment. |
| CI/CD | **GitHub Actions** (lint/typecheck/test/build) → **Vercel** (deploy) | Zero-config Next.js hosting, preview deployments per PR, matches "engineering simplicity over unnecessary infra." |
| Local dev DB | **Docker Compose (Postgres)** | Reproducible local environment; production DB is BYO (documented for Neon/Supabase/Railway/RDS). |

**Explicitly rejected:** microservices (single bounded domain, doesn't need it), Kubernetes (a
single Next.js service doesn't need container orchestration), a message bus/event-driven
architecture (match progression is a synchronous, transactional state change — introducing
async messaging would add failure modes without benefit), a dedicated real-time
pub/sub service (polling + SSE covers the actual UX need at this scale).

## 7. Architecture Overview

Three logical layers, one deployable unit:
1. **Presentation** — Next.js Server/Client Components, Tailwind/shadcn.
2. **API/domain** — Next.js Route Handlers, one module per bounded context
   (`auth`, `tournaments`, `participants`, `matches`, `brackets`, `predictions`,
   `notifications`), each enforcing role-based authorization server-side before touching
   Prisma.
3. **Data** — PostgreSQL via Prisma, single source of truth (directly preserving the
   original's "centralized control" principle, now enforced through an API instead of raw DB
   access).

Bracket generation/progression is isolated in a **pure, dependency-free domain module**
(`lib/bracket-engine`) so it is unit-testable without a database or HTTP layer — this is the
most business-critical logic in the system (an off-by-one in single-elimination seeding
corrupts an entire tournament) and gets tested in isolation.

See `docs/diagrams/` for the Use Case, ERD, Component, Sequence, Activity, and Deployment
diagrams generated from this architecture.

## 8. Security Model

- Passwords: bcrypt, never SHA-256-only (original scheme upgraded).
- AuthN: Auth.js session (JWT), httpOnly cookies.
- AuthZ: server-side role checks in every route handler (never trust client-submitted role);
  resource-level checks (e.g., only the owning Organizer can edit *their* tournament).
- Input validation: Zod schemas on every mutating endpoint.
- Prediction integrity: unique DB constraint `(userId, matchId)` — duplicate prevention is
  enforced at the database level, not just in application code.
- Secrets: `.env` (never committed), `.env.example` documents every required variable.
- Rate limiting on auth endpoints; audit log for organizer-privileged actions (score entry,
  participant removal, tournament deletion).

## 9. Testing Strategy

- **Unit**: bracket engine (seeding, bye assignment, progression, round-robin standings,
  edge cases: 1 participant, odd counts, non-power-of-2 brackets).
- **Integration**: API route handlers against a test Postgres instance (authz boundaries,
  duplicate-prediction rejection, score-entry progression).
- **E2E (Playwright)**: organizer creates tournament → adds participants → generates bracket →
  enters scores → champion declared; participant registers → predicts → gets notified.

## 10. Roadmap Beyond This Build

Documented in `README.md` "Roadmap" section: double elimination/Swiss formats, payments,
mobile push, team rosters, AI-assisted features — intentionally deferred, not fabricated as
done.

## 11. Production-Readiness Audit

Honest self-assessment against the "Definition of Done" in the original brief. Status as of
this build:

### Solid / genuinely production-grade
- **Core workflows fully implemented and verified end-to-end**: register → login → create
  tournament → add/approve participants → generate bracket → enter scores → automatic
  progression → champion declared. Verified both by automated tests (18 passing: 16 pure
  bracket-engine unit tests + 2 transactional integration tests against real Postgres) and by
  a manual browser walkthrough during development (screenshots/network traces confirmed the
  full flow, including live SWR-driven UI updates on score entry).
- **Database integrity**: all multi-step state changes (bracket generation, score entry +
  progression) run inside Prisma transactions; duplicate predictions are blocked by a DB-level
  unique constraint, not just application code.
- **Authorization**: every mutating route re-checks role and resource ownership server-side;
  client-submitted roles are never trusted.
- **Type safety**: strict TypeScript throughout, zero `tsc --noEmit` errors, zero ESLint
  errors/warnings, clean production build.
- **CI**: lint + typecheck + full test suite + build run on every push/PR via GitHub Actions,
  against a real ephemeral Postgres service container.
- **Live production deployment with a real database**: the app is deployed on Vercel
  (https://bracketeer-zeta.vercel.app) connected to a Neon Postgres database provisioned
  through Vercel's marketplace integration, with migrations applied and demo data seeded.
  Verified live: tournament discovery, bracket rendering with correct seeding, stats, and
  auth pages all work end-to-end against production data. (The Supabase org used earlier in
  development was at its 2-project free-tier limit, which is why Neon was chosen instead —
  see §3.)

### Real, disclosed gaps (not hidden, not fabricated as done)
- **No Playwright/browser-level automated e2e suite.** Core flows were verified manually
  during development, not via a committed, repeatable browser-automation test. This is the
  single highest-value next testing investment.
- **No rate limiting on auth endpoints.** Brute-force protection is not yet implemented.
- **No error-tracking/observability service wired in** (e.g., Sentry) — `src/app/error.tsx`
  has a marked integration point but currently only logs to the console.
- **No automated dependency vulnerability scanning in CI** (`npm audit` / Dependabot not yet
  configured).
- **Single-region, no caching layer, no background job runner** — appropriate for current
  scale per the "engineering simplicity" directive, but would need revisiting under real
  concurrent load (e.g., a popular tournament's bracket page under heavy simultaneous
  traffic would rely entirely on Vercel's default caching + Postgres connection pooling
  headroom).
- **Notifications are polling-based**, not push — acceptable per the original architecture's
  own design (§2, §6) but means no OS-level push notifications for closed-tab users.

### Path to fully ship-ready
1. Provision a managed production Postgres (Neon/Supabase/Railway/RDS) and run
   `prisma migrate deploy` against it.
2. Add a Playwright e2e suite covering the organizer and participant critical paths.
3. Add basic rate limiting (e.g., Vercel's built-in or an Upstash-backed limiter) to
   `/api/register` and the credentials auth endpoint.
4. Wire in an error-tracking service.
5. Enable Dependabot + `npm audit --audit-level=high` as a CI step.

None of the above block the app from running correctly today — they are the gap between
"correct and deployable" (achieved) and "battle-hardened at scale" (not yet, and honestly
labeled as such).
