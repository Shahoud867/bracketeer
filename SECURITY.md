# Security Policy

## Reporting a vulnerability

Please **do not** open a public GitHub issue for security vulnerabilities. Instead, use
GitHub's [private security advisory](../../security/advisories/new) feature on this
repository, or contact the maintainer directly.

Include:
- A description of the vulnerability and its potential impact
- Steps to reproduce
- Any relevant logs or screenshots

## Scope

This is a personal/portfolio project, not a commercial product with an SLA. Best-effort
response, no bug bounty.

## Current security model (summary)

See [BLUEPRINT.md §8](./BLUEPRINT.md) and [README.md → Security](./README.md#security) for
the full write-up. Highlights:

- bcrypt password hashing (cost 12)
- Server-side role + resource-ownership checks on every mutating API route
- Zod validation on all mutating endpoints
- Database-level unique constraint preventing duplicate predictions
- Secrets via environment variables only, never committed

## Known limitations (tracked, not hidden)

- No rate limiting on auth endpoints yet (brute-force mitigation is a roadmap item).
- No automated dependency vulnerability scanning configured in CI yet (`npm audit` can be run
  manually; wiring it into CI is a follow-up).
- No CSRF-specific hardening beyond Auth.js's built-in CSRF token — sufficient for the
  cookie-based session model in use, but called out here for transparency.
