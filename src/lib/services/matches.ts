import { prisma } from "@/lib/prisma";
import { BracketEngineError } from "@/lib/bracket-engine/types";

/**
 * Enters/updates a match score, determines the winner, advances them into the next
 * bracket match (single elimination) if applicable, resolves any predictions made on
 * this match, and marks the tournament COMPLETED once its final match finishes.
 *
 * All of this happens inside one transaction — a half-applied score entry (winner
 * recorded but progression not wired, or vice versa) would corrupt the bracket.
 */
export async function enterMatchScore(params: {
  matchId: string;
  scoreA: number;
  scoreB: number;
  actorId: string;
}) {
  const { matchId, scoreA, scoreB, actorId } = params;

  return prisma.$transaction(async (tx) => {
    const match = await tx.match.findUnique({
      where: { id: matchId },
      include: { tournament: true },
    });
    if (!match) throw new BracketEngineError("Match not found");
    if (!match.participantAId || !match.participantBId) {
      throw new BracketEngineError("Match does not have two participants yet");
    }
    if (match.status === "COMPLETED") {
      throw new BracketEngineError("Match has already been completed");
    }
    if (scoreA === scoreB && match.tournament.format === "SINGLE_ELIMINATION") {
      throw new BracketEngineError(
        "Single elimination matches cannot end in a draw"
      );
    }

    const winnerId =
      scoreA > scoreB ? match.participantAId : scoreA < scoreB ? match.participantBId : null;

    const updated = await tx.match.update({
      where: { id: matchId },
      data: {
        scoreA,
        scoreB,
        winnerId,
        status: "COMPLETED",
        completedAt: new Date(),
      },
    });

    // Single-elimination progression: push the winner into the next match's slot.
    if (match.tournament.format === "SINGLE_ELIMINATION" && winnerId && match.nextMatchId) {
      const field = match.nextMatchSlot === "B" ? "participantBId" : "participantAId";
      await tx.match.update({
        where: { id: match.nextMatchId },
        data: { [field]: winnerId },
      });
    }

    // Resolve predictions made on this match.
    const predictions = await tx.prediction.findMany({ where: { matchId } });
    for (const p of predictions) {
      await tx.prediction.update({
        where: { id: p.id },
        data: { correct: winnerId ? p.predictedWinnerId === winnerId : false },
      });
    }

    // Tournament-completion check: no remaining non-completed, non-bye matches.
    const remaining = await tx.match.count({
      where: {
        tournamentId: match.tournamentId,
        status: { notIn: ["COMPLETED", "BYE", "CANCELLED"] },
      },
    });
    let championId: string | null = null;
    if (remaining === 0) {
      if (match.tournament.format === "SINGLE_ELIMINATION") {
        // Champion = winner of the highest-round match.
        const finalMatch = await tx.match.findFirst({
          where: { tournamentId: match.tournamentId },
          orderBy: { round: "desc" },
        });
        championId = finalMatch?.winnerId ?? null;
      }
      await tx.tournament.update({
        where: { id: match.tournamentId },
        data: { status: "COMPLETED", endsAt: new Date() },
      });

      await tx.notification.create({
        data: {
          type: "SYSTEM_END",
          title: `${match.tournament.name} has concluded`,
          body: championId
            ? "The champion has been decided — check the results!"
            : "Final standings are in — check the results!",
          tournamentId: match.tournamentId,
        },
      });
    }

    await tx.auditLog.create({
      data: {
        actorId,
        tournamentId: match.tournamentId,
        action: "MATCH_SCORE_ENTERED",
        metadata: { matchId, scoreA, scoreB, winnerId },
      },
    });

    return { match: updated, championId };
  });
}
