import { describe, expect, it } from "vitest";
import {
  standardSeedOrder,
  nextPowerOfTwo,
  generateSingleElimination,
  nextMatchSlot,
  totalRoundsFor,
} from "@/lib/bracket-engine/single-elimination";
import { generateRoundRobin, computeStandings } from "@/lib/bracket-engine/round-robin";
import { BracketEngineError, ParticipantRef } from "@/lib/bracket-engine/types";

function refs(n: number): ParticipantRef[] {
  return Array.from({ length: n }, (_, i) => ({ id: `p${i + 1}`, seed: i + 1 }));
}

describe("standardSeedOrder", () => {
  it("matches known seeding orders", () => {
    expect(standardSeedOrder(2)).toEqual([1, 2]);
    expect(standardSeedOrder(4)).toEqual([1, 4, 2, 3]);
    expect(standardSeedOrder(8)).toEqual([1, 8, 4, 5, 2, 7, 3, 6]);
  });

  it("rejects non-power-of-2 sizes", () => {
    expect(() => standardSeedOrder(6)).toThrow(BracketEngineError);
  });
});

describe("nextPowerOfTwo", () => {
  it("rounds up correctly", () => {
    expect(nextPowerOfTwo(1)).toBe(1);
    expect(nextPowerOfTwo(2)).toBe(2);
    expect(nextPowerOfTwo(3)).toBe(4);
    expect(nextPowerOfTwo(5)).toBe(8);
    expect(nextPowerOfTwo(8)).toBe(8);
    expect(nextPowerOfTwo(9)).toBe(16);
  });
});

describe("generateSingleElimination", () => {
  it("throws with fewer than 2 participants", () => {
    expect(() => generateSingleElimination(refs(1))).toThrow(BracketEngineError);
    expect(() => generateSingleElimination([])).toThrow(BracketEngineError);
  });

  it("produces a single final match for 2 participants", () => {
    const matches = generateSingleElimination(refs(2));
    expect(matches).toHaveLength(1);
    expect(matches[0].round).toBe(1);
    expect(matches[0].isBye).toBe(false);
  });

  it("produces correct round/match counts for a power-of-2 field (8)", () => {
    const matches = generateSingleElimination(refs(8));
    // round1: 4, round2: 2, round3: 1 = 7 total
    expect(matches).toHaveLength(7);
    expect(matches.filter((m) => m.round === 1)).toHaveLength(4);
    expect(matches.filter((m) => m.round === 2)).toHaveLength(2);
    expect(matches.filter((m) => m.round === 3)).toHaveLength(1);
    expect(matches.every((m) => !m.isBye)).toBe(true);
  });

  it("assigns byes to top seeds for a non-power-of-2 field (5)", () => {
    const matches = generateSingleElimination(refs(5));
    const round1 = matches.filter((m) => m.round === 1);
    // bracket size rounds up to 8 -> 4 round-1 matches
    expect(round1).toHaveLength(4);
    const byes = round1.filter((m) => m.isBye);
    // 8 - 5 = 3 byes
    expect(byes).toHaveLength(3);
    // top seed (p1) must get a bye
    const p1Match = round1.find(
      (m) => m.participantAId === "p1" || m.participantBId === "p1"
    );
    expect(p1Match?.isBye).toBe(true);
  });

  it("never places the same participant in two round-1 matches", () => {
    const matches = generateSingleElimination(refs(6));
    const round1 = matches.filter((m) => m.round === 1);
    const seen = new Set<string>();
    for (const m of round1) {
      for (const id of [m.participantAId, m.participantBId]) {
        if (!id) continue;
        expect(seen.has(id)).toBe(false);
        seen.add(id);
      }
    }
  });

  it("computes total rounds correctly", () => {
    expect(totalRoundsFor(2)).toBe(1);
    expect(totalRoundsFor(3)).toBe(2);
    expect(totalRoundsFor(4)).toBe(2);
    expect(totalRoundsFor(5)).toBe(3);
    expect(totalRoundsFor(16)).toBe(4);
  });
});

describe("nextMatchSlot", () => {
  it("returns undefined for the final round", () => {
    expect(nextMatchSlot(3, 0, 3)).toBeUndefined();
  });

  it("maps round-1 positions into round-2 slots alternately", () => {
    expect(nextMatchSlot(1, 0, 3)).toEqual({ round: 2, position: 0, slot: "A" });
    expect(nextMatchSlot(1, 1, 3)).toEqual({ round: 2, position: 0, slot: "B" });
    expect(nextMatchSlot(1, 2, 3)).toEqual({ round: 2, position: 1, slot: "A" });
  });
});

describe("generateRoundRobin", () => {
  it("throws with fewer than 2 participants", () => {
    expect(() => generateRoundRobin(refs(1))).toThrow(BracketEngineError);
  });

  it("schedules every pair exactly once for an even field", () => {
    const p = refs(4);
    const matches = generateRoundRobin(p);
    expect(matches).toHaveLength(6); // C(4,2)
    const pairs = new Set(
      matches.map((m) => [m.participantAId, m.participantBId].sort().join("-"))
    );
    expect(pairs.size).toBe(6);
  });

  it("schedules every pair exactly once for an odd field (bye rotates)", () => {
    const p = refs(5);
    const matches = generateRoundRobin(p);
    expect(matches).toHaveLength(10); // C(5,2)
    const pairs = new Set(
      matches.map((m) => [m.participantAId, m.participantBId].sort().join("-"))
    );
    expect(pairs.size).toBe(10);
  });

  it("gives each participant exactly one match per round in an even field", () => {
    const p = refs(4);
    const matches = generateRoundRobin(p);
    const rounds = new Set(matches.map((m) => m.round));
    for (const round of rounds) {
      const inRound = matches.filter((m) => m.round === round);
      const ids = inRound.flatMap((m) => [m.participantAId, m.participantBId]);
      expect(new Set(ids).size).toBe(ids.length); // no duplicates = no double-booking
    }
  });
});

describe("computeStandings", () => {
  it("ranks by points, then goal difference, then goals for", () => {
    const p = refs(3);
    const standings = computeStandings(
      p,
      [
        { participantAId: "p1", participantBId: "p2", scoreA: 3, scoreB: 1 },
        { participantAId: "p2", participantBId: "p3", scoreA: 2, scoreB: 2 },
        { participantAId: "p1", participantBId: "p3", scoreA: 1, scoreB: 1 },
      ],
      { win: 3, draw: 1, loss: 0 }
    );

    expect(standings[0].participantId).toBe("p1"); // 3+1 = 4 pts
    expect(standings[0].points).toBe(4);
    const p2 = standings.find((s) => s.participantId === "p2")!;
    const p3 = standings.find((s) => s.participantId === "p3")!;
    expect(p2.points).toBe(1);
    expect(p3.points).toBe(2);
  });
});
