# System Architecture

Single deployable Next.js application (see [BLUEPRINT.md](../../BLUEPRINT.md) §6-7 for the
stack rationale). No microservices, no message bus — one bounded domain, one service.

```mermaid
graph TB
    subgraph Client["Browser"]
        UI[React Server + Client Components]
    end

    subgraph Vercel["Next.js App (Vercel)"]
        RSC[Server Components<br/>pages, data fetching]
        API[Route Handlers<br/>/api/*]
        AuthJS[Auth.js session/JWT]
        Proxy[proxy.ts<br/>route protection]
        Engine[bracket-engine<br/>pure domain logic]
    end

    subgraph Data["Postgres (BYO host: Neon / Supabase / Railway / RDS)"]
        DB[(Relational schema<br/>via Prisma)]
    end

    UI -->|fetch / SWR polling| API
    UI -->|server-rendered HTML| RSC
    Proxy -->|redirect if unauthenticated| UI
    API --> AuthJS
    API --> Engine
    RSC --> Engine
    Engine -->|Prisma Client| DB
    API -->|Prisma Client| DB
    AuthJS -->|Prisma Adapter| DB
```

**Why this shape:** the original architecture's core principle — a centralized server as
single source of truth with role-enforced access — carries forward directly. What changes is
*how* that's enforced: the original had clients talk to MySQL directly; here, every mutation
passes through a Route Handler that re-validates the actor's role and resource ownership
server-side (`src/lib/authz.ts`) before touching Prisma. The bracket engine is deliberately
isolated with zero framework/DB imports so tournament logic can be unit-tested without spinning
up a server or database.
