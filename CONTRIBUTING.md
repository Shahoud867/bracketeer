# Contributing

Bracketeer is currently maintained as a solo project without a formal contribution process,
but issues, forks, and small PRs are welcome.

## Development workflow

1. Fork and clone the repo.
2. `npm install`, then follow [README.md → Getting started](./README.md#getting-started).
3. Create a branch off `main`: `git checkout -b feature/short-description`.
4. Make your change. Keep it scoped — one logical change per PR.
5. Before opening a PR, run everything CI runs:
   ```bash
   npm run lint
   npm run typecheck
   npm test
   npm run build
   ```
6. Write or update tests for any change to `src/lib/bracket-engine` or `src/lib/services` —
   these are the highest-risk business logic in the app and should stay well covered.
7. Open a PR describing what changed and why. Link any related issue.

## Code style

- TypeScript everywhere; avoid `any`.
- Server-side authorization checks belong in `src/lib/authz.ts` helpers, not scattered ad-hoc
  checks in route handlers.
- Shared validation lives in `src/lib/validation.ts` (one Zod schema per shape, used by both
  client forms and server route handlers).
- Prettier formatting: `npm run format` before committing.

## Reporting bugs / requesting features

Open a GitHub issue. For security issues, see [SECURITY.md](./SECURITY.md) instead of a public
issue.
