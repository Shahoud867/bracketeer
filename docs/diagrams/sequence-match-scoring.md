# Sequence Diagram — Entering a Match Score & Bracket Progression

The highest-risk workflow in the system: one score entry must atomically update the match,
advance the winner, resolve predictions, and potentially complete the tournament.

```mermaid
sequenceDiagram
    actor Organizer
    participant UI as Manage Dashboard (client)
    participant API as POST /api/matches/[id]/score
    participant Authz as authz.ts
    participant Svc as matches.ts (enterMatchScore)
    participant DB as Postgres (transaction)

    Organizer->>UI: Enter score, click Save
    UI->>API: POST { scoreA, scoreB }
    API->>Authz: requireTournamentOrganizer(tournamentId)
    Authz-->>API: user (or 401/403)
    API->>Svc: enterMatchScore(matchId, scores, actorId)

    Svc->>DB: BEGIN TRANSACTION
    Svc->>DB: find match + tournament
    alt match already completed or missing a participant
        Svc-->>API: throw BracketEngineError
        API-->>UI: 400 error
    else valid
        Svc->>DB: update match (score, winner, status=COMPLETED)
        opt single elimination & has nextMatchId
            Svc->>DB: update next match's slot A/B = winnerId
        end
        Svc->>DB: resolve predictions on this match (correct = true/false)
        Svc->>DB: count remaining non-final matches
        opt remaining == 0
            Svc->>DB: update tournament status = COMPLETED
            Svc->>DB: create SYSTEM_END notification
        end
        Svc->>DB: create AuditLog row
        Svc->>DB: COMMIT
        Svc-->>API: { match, championId? }
        API-->>UI: 200 { match, championId }
        UI->>UI: SWR revalidate matches, stats, standings
    end
```

Everything after `BEGIN TRANSACTION` either all commits or all rolls back — a half-applied
score entry (winner recorded but not advanced, or advanced but not recorded) would corrupt the
bracket, so this cannot be a sequence of independent writes.
