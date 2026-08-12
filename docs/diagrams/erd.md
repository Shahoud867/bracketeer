# Entity-Relationship Diagram

Generated from [`prisma/schema.prisma`](../../prisma/schema.prisma) — this is the actual
implemented schema, not an aspirational design.

```mermaid
erDiagram
    User ||--o{ Tournament : organizes
    User ||--o{ Participant : "plays as (optional)"
    User ||--o{ Prediction : makes
    User ||--o{ Notification : receives
    User ||--o{ AuditLog : performs

    Tournament ||--o{ Participant : has
    Tournament ||--o{ Match : has
    Tournament ||--o{ Notification : "broadcasts to"
    Tournament ||--o{ AuditLog : "scoped to"

    Participant ||--o{ Match : "plays as A"
    Participant ||--o{ Match : "plays as B"
    Participant ||--o{ Match : wins

    Match ||--o{ Prediction : "predicted by users"
    Match }o--o| Match : "advances winner into"

    User {
        string id PK
        string email UK
        string passwordHash
        Role role
    }
    Tournament {
        string id PK
        string slug UK
        string organizerId FK
        TournamentFormat format
        TournamentStatus status
        int maxParticipants
    }
    Participant {
        string id PK
        string tournamentId FK
        string userId FK "nullable"
        int seed "nullable"
        ParticipantStatus status
    }
    Match {
        string id PK
        string tournamentId FK
        int round
        int position
        string participantAId FK "nullable"
        string participantBId FK "nullable"
        string winnerId FK "nullable"
        string nextMatchId FK "nullable, self-ref"
        MatchStatus status
    }
    Prediction {
        string id PK
        string userId FK
        string matchId FK
        string predictedWinnerId
    }
    Notification {
        string id PK
        string recipientId FK "nullable = broadcast"
        string tournamentId FK "nullable"
        NotificationType type
        datetime expiresAt "nullable"
    }
    AuditLog {
        string id PK
        string actorId FK
        string tournamentId FK "nullable"
        string action
        json metadata
    }
```

**Key design choices:**
- `Prediction` has a **unique constraint on `(userId, matchId)`** — duplicate-prevention from
  the original spec (module 2.7) enforced at the database level, not just in application code.
- `Match.nextMatchId` self-references the bracket's next round, letting single-elimination
  progression be a plain foreign-key update inside a transaction rather than a recomputed tree.
- `Participant.userId` is nullable — an organizer can seed a placeholder participant with no
  linked account (e.g., a team name) per the original "Add Participants" organizer use case.
