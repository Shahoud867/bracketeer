/**
 * Bracket engine domain types.
 *
 * This module is intentionally dependency-free (no Prisma, no DB, no framework imports)
 * so the core tournament logic can be unit tested in isolation and reused regardless of
 * how it's persisted. See BLUEPRINT.md §7.
 */

export type ParticipantRef = {
  id: string;
  seed?: number | null;
};

export type GeneratedMatch = {
  round: number;
  position: number;
  participantAId: string | null;
  participantBId: string | null;
  /** true when this match has no real opponent B and A auto-advances */
  isBye: boolean;
};

export type StandingsRow = {
  participantId: string;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  points: number;
  scoreFor: number;
  scoreAgainst: number;
};

export class BracketEngineError extends Error {}
