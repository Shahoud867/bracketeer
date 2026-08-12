import { BracketEngineError, GeneratedMatch, ParticipantRef } from "./types";

/**
 * Standard single-elimination seeding order for a bracket of size `n` (power of 2).
 * Produces the classic "1 vs n, 2 vs n-1, ..." pairing that keeps top seeds apart
 * for as long as possible. Returns an array of seed numbers (1-indexed) in bracket-slot order.
 *
 * e.g. size 4  -> [1, 4, 2, 3]
 *      size 8  -> [1, 8, 4, 5, 2, 7, 3, 6]
 */
export function standardSeedOrder(size: number): number[] {
  if (size < 1 || (size & (size - 1)) !== 0) {
    throw new BracketEngineError("size must be a power of 2");
  }
  if (size === 1) return [1];

  let rounds: number[][] = [[1, 2]];
  let current = 2;
  while (current < size) {
    const next: number[][] = [];
    for (const pair of rounds) {
      const sum = current * 2 + 1;
      next.push([pair[0], sum - pair[0]]);
      next.push([pair[1], sum - pair[1]]);
    }
    rounds = next;
    current *= 2;
  }
  return rounds.flat();
}

/** Smallest power of 2 >= n. */
export function nextPowerOfTwo(n: number): number {
  if (n < 1) return 1;
  return 2 ** Math.ceil(Math.log2(n));
}

/**
 * Generates the full single-elimination bracket structure (all rounds) for a set of
 * participants. Participants are seeded by their `seed` field (ascending; unseeded
 * participants are appended in given order and seeded last). Byes are assigned to the
 * top seeds when the field isn't a power of 2, per standard tournament convention.
 *
 * Returns matches for every round; round-1 matches with only one real participant are
 * marked `isBye: true` — callers should auto-advance that participant with no actual
 * match played.
 */
export function generateSingleElimination(
  participants: ParticipantRef[]
): GeneratedMatch[] {
  if (participants.length < 2) {
    throw new BracketEngineError(
      "single elimination requires at least 2 participants"
    );
  }

  const sorted = [...participants].sort((a, b) => {
    const sa = a.seed ?? Number.MAX_SAFE_INTEGER;
    const sb = b.seed ?? Number.MAX_SAFE_INTEGER;
    return sa - sb;
  });

  const bracketSize = nextPowerOfTwo(sorted.length);
  const seedOrder = standardSeedOrder(bracketSize);

  // slot[i] = participant placed at seed position (i+1), or null for a bye slot
  const slots: (ParticipantRef | null)[] = new Array(bracketSize).fill(null);
  seedOrder.forEach((seedNum, slotIndex) => {
    slots[slotIndex] = sorted[seedNum - 1] ?? null;
  });

  const totalRounds = Math.log2(bracketSize);
  const matches: GeneratedMatch[] = [];

  // Round 1 from slots
  let roundMatches: { a: ParticipantRef | null; b: ParticipantRef | null }[] =
    [];
  for (let i = 0; i < bracketSize; i += 2) {
    roundMatches.push({ a: slots[i], b: slots[i + 1] });
  }

  for (let round = 1; round <= totalRounds; round++) {
    const nextRoundMatches: { a: ParticipantRef | null; b: ParticipantRef | null }[] =
      [];
    roundMatches.forEach((m, position) => {
      const isBye = round === 1 && (!m.a || !m.b) && (m.a || m.b) != null;
      matches.push({
        round,
        position,
        participantAId: m.a?.id ?? null,
        participantBId: m.b?.id ?? null,
        isBye: !!isBye,
      });

      if (round < totalRounds) {
        const nextIndex = Math.floor(position / 2);
        if (!nextRoundMatches[nextIndex]) {
          nextRoundMatches[nextIndex] = { a: null, b: null };
        }
        // Placeholder — actual winner is filled in once round 1 byes resolve or
        // scores are entered. Callers wire nextMatchId via round/position math below.
      }
    });
    roundMatches = nextRoundMatches;
  }

  return matches;
}

/**
 * Given a match's round and position, compute the round/position of the match its
 * winner advances into (undefined if it's the final).
 */
export function nextMatchSlot(
  round: number,
  position: number,
  totalRounds: number
): { round: number; position: number; slot: "A" | "B" } | undefined {
  if (round >= totalRounds) return undefined;
  return {
    round: round + 1,
    position: Math.floor(position / 2),
    slot: position % 2 === 0 ? "A" : "B",
  };
}

export function totalRoundsFor(participantCount: number): number {
  return Math.log2(nextPowerOfTwo(Math.max(participantCount, 2)));
}
