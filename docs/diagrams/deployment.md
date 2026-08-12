# Deployment Diagram

```mermaid
graph TB
    subgraph Users
        Browser[Organizer / Participant / Visitor browsers]
    end

    subgraph GitHub
        Repo[GitHub repository]
        Actions[GitHub Actions CI\nlint, typecheck, test, build]
    end

    subgraph Vercel["Vercel (Production)"]
        Edge[Edge network / CDN]
        Serverless[Next.js serverless functions\nRoute Handlers + SSR]
    end

    subgraph DBHost["Postgres host (BYO — Neon / Supabase / Railway / RDS)"]
        Prod[(Production database)]
    end

    subgraph Local["Local development"]
        Dev[next dev]
        Docker[docker-compose\nPostgres 16]
    end

    Browser -->|HTTPS| Edge --> Serverless --> Prod
    Repo --> Actions -->|on push to main, if checks pass| Vercel
    Dev --> Docker

    classDef host fill:#5b3df0,color:#fff,stroke:none;
    class Serverless host;
```

**Environments:**
- **Local** — `docker-compose up -d db` (Postgres 16) + `npm run dev`, using `.env` (see
  `.env.example`).
- **CI** — GitHub Actions spins up an ephemeral Postgres service container for the
  integration test suite, then runs lint/typecheck/unit+integration tests/build.
- **Production** — Vercel-hosted Next.js app, connected to a production Postgres instance the
  operator provisions and points `DATABASE_URL` at (see README "Deployment" section — this is
  the "connect real hosting later" step called out in BLUEPRINT.md §3/§6).
