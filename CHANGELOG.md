# Changelog

This project follows [Semantic Versioning](https://semver.org/) once it reaches a tagged
`v1.0.0` release. Until then, changes are tracked here as they land on `main`.

## [Unreleased] — 0.1.0

### Added
- Complete rebuild of Bracketeer as a Next.js + PostgreSQL web application (see
  [BLUEPRINT.md](./BLUEPRINT.md) for the full rationale versus the original C#/MySQL desktop
  app).
- Auth.js-based authentication with Participant/Organizer/Admin roles.
- Tournament creation & lifecycle management (Draft → Registration → In Progress → Completed).
- Single Elimination bracket engine: standard seeding, automatic byes, transactional
  progression.
- Round Robin scheduling (circle method) and live standings table.
- Match score entry with atomic winner advancement, prediction resolution, and
  tournament-completion detection.
- Predictions module with database-enforced duplicate prevention.
- Notifications: system alerts (schedule/start/end) + organizer announcements, with auto-expiry.
- Organizer, participant, and public dashboards/discovery pages.
- Unit tests for the bracket engine + integration tests for the transactional service layer.
- CI pipeline (GitHub Actions): lint, typecheck, test, build.
- Mermaid diagrams: use case, ERD, architecture, sequence, activity, deployment.

### Roadmap (not yet implemented — see README "Roadmap")
- Double elimination / Swiss formats
- Playwright end-to-end test suite
- Payments/entry fees, mobile push notifications, multi-account team rosters
