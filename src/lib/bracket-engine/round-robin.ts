import { BracketEngineError, GeneratedMatch, ParticipantRef, StandingsRow } from "./types";

/**
 * Generates a full round-robin schedule using the circle method: every participant
 * plays every other participant exactly once. If the number of participants is odd,
 * a "ghost" bye participant is added and any match against it is skipped.
 *
 * `round` in the returned matches represents the round-robin "matchday" (1-indexed).
 * `position` is the match's index within that matchday.
 */
export function generateRoundRobin(
  participants: ParticipantRef[]
): GeneratedMatch[] {
  if (participants.length < 2) {
    throw new BracketEngineError("round robin requires at least 2 participants");
  }

  const ids: (string | null)[] = participants.map((p) => p.id);
  const hasGhost = ids.length % 2 !== 0;
  if (hasGhost) ids.push(null); // bye slot

  const n = ids.length;
  const totalRounds = n - 1;
  const half = n / 2;

  // Circle method: fix ids[0], rotate the rest.
  let arr = [...ids];
  const matches: GeneratedMatch[] = [];

  for (let round = 1; round <= totalRounds; round++) {
    let position = 0;
    for (let i = 0; i < half; i++) {
      const a = arr[i];
      const b = arr[n - 1 - i];
      if (a !== null && b !== null) {
        matches.push({
          round,
          position: position++,
          participantAId: a,
          participantBId: b,
          isBye: false,
        });
      }
      // matches against the ghost slot are simply not scheduled (natural bye week)
    }
    // rotate all but the first element
    arr = [arr[0], arr[n - 1], ...arr.slice(1, n - 1)];
  }

  return matches;
}

type CompletedMatch = {
  participantAId: string;
  participantBId: string;
  scoreA: number;
  scoreB: number;
};

/**
 * Computes round-robin standings from a set of completed matches.
 * Sort order: points desc, then score differential desc, then scoreFor desc.
 */
export function computeStandings(
  participants: ParticipantRef[],
  completedMatches: CompletedMatch[],
  points: { win: number; draw: number; loss: number }
): StandingsRow[] {
  const table = new Map<string, StandingsRow>();
  for (const p of participants) {
    table.set(p.id, {
      participantId: p.id,
      played: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      points: 0,
      scoreFor: 0,
      scoreAgainst: 0,
    });
  }

  for (const m of completedMatches) {
    const rowA = table.get(m.participantAId);
    const rowB = table.get(m.participantBId);
    if (!rowA || !rowB) continue;

    rowA.played++;
    rowB.played++;
    rowA.scoreFor += m.scoreA;
    rowA.scoreAgainst += m.scoreB;
    rowB.scoreFor += m.scoreB;
    rowB.scoreAgainst += m.scoreA;

    if (m.scoreA > m.scoreB) {
      rowA.wins++;
      rowA.points += points.win;
      rowB.losses++;
      rowB.points += points.loss;
    } else if (m.scoreA < m.scoreB) {
      rowB.wins++;
      rowB.points += points.win;
      rowA.losses++;
      rowA.points += points.loss;
    } else {
      rowA.draws++;
      rowB.draws++;
      rowA.points += points.draw;
      rowB.points += points.draw;
    }
  }

  return Array.from(table.values()).sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    const diffA = a.scoreFor - a.scoreAgainst;
    const diffB = b.scoreFor - b.scoreAgainst;
    if (diffB !== diffA) return diffB - diffA;
    return b.scoreFor - a.scoreFor;
  });
}
