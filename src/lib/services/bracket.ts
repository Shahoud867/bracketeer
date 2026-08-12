import { prisma } from "@/lib/prisma";
import { BracketEngineError } from "@/lib/bracket-engine/types";
import {
  generateSingleElimination,
  totalRoundsFor,
  nextMatchSlot,
} from "@/lib/bracket-engine/single-elimination";
import { generateRoundRobin } from "@/lib/bracket-engine/round-robin";

/**
 * Generates the match schedule for a tournament from its current approved participant
 * list, and transitions the tournament into IN_PROGRESS. Idempotency guard: refuses to
 * run twice (would silently duplicate matches / corrupt an in-progress bracket).
 */
export async function generateBracketForTournament(tournamentId: string, actorId: string) {
  return prisma.$transaction(async (tx) => {
    const tournament = await tx.tournament.findUnique({ where: { id: tournamentId } });
    if (!tournament) throw new BracketEngineError("Tournament not found");

    const existingMatchCount = await tx.match.count({ where: { tournamentId } });
    if (existingMatchCount > 0) {
      throw new BracketEngineError("Bracket has already been generated for this tournament");
    }

    const participants = await tx.participant.findMany({
      where: { tournamentId, status: "APPROVED" },
      orderBy: { createdAt: "asc" },
    });
    if (participants.length < 2) {
      throw new BracketEngineError("At least 2 approved participants are required");
    }

    const refs = participants.map((p) => ({ id: p.id, seed: p.seed }));

    if (tournament.format === "SINGLE_ELIMINATION") {
      const generated = generateSingleElimination(refs);
      const totalRounds = totalRoundsFor(participants.length);
      const idByRoundPos = new Map<string, string>();

      for (const m of generated) {
        const created = await tx.match.create({
          data: {
            tournamentId,
            round: m.round,
            position: m.position,
            participantAId: m.participantAId,
            participantBId: m.participantBId,
            status: m.isBye ? "BYE" : "SCHEDULED",
            winnerId: m.isBye ? m.participantAId ?? m.participantBId : null,
          },
        });
        idByRoundPos.set(`${m.round}-${m.position}`, created.id);
      }

      for (const m of generated) {
        const next = nextMatchSlot(m.round, m.position, totalRounds);
        if (!next) continue;
        const thisId = idByRoundPos.get(`${m.round}-${m.position}`);
        const nextId = idByRoundPos.get(`${next.round}-${next.position}`);
        if (!thisId || !nextId) continue;
        await tx.match.update({
          where: { id: thisId },
          data: { nextMatchId: nextId, nextMatchSlot: next.slot },
        });

        // If this round-1 match was a bye, immediately propagate the auto-advanced
        // participant into the next match's slot.
        if (m.isBye) {
          const winnerId = m.participantAId ?? m.participantBId;
          const field = next.slot === "B" ? "participantBId" : "participantAId";
          await tx.match.update({ where: { id: nextId }, data: { [field]: winnerId } });
        }
      }
    } else {
      const generated = generateRoundRobin(refs);
      for (const m of generated) {
        await tx.match.create({
          data: {
            tournamentId,
            round: m.round,
            position: m.position,
            participantAId: m.participantAId,
            participantBId: m.participantBId,
            status: "SCHEDULED",
          },
        });
      }
    }

    await tx.tournament.update({
      where: { id: tournamentId },
      data: { status: "IN_PROGRESS", startsAt: tournament.startsAt ?? new Date() },
    });

    await tx.notification.create({
      data: {
        type: "SYSTEM_START",
        title: `${tournament.name} has started`,
        body: "The bracket has been generated — matches are now scheduled.",
        tournamentId,
      },
    });

    await tx.auditLog.create({
      data: {
        actorId,
        tournamentId,
        action: "BRACKET_GENERATED",
        metadata: { participantCount: participants.length, format: tournament.format },
      },
    });

    return tx.match.findMany({ where: { tournamentId }, orderBy: [{ round: "asc" }, { position: "asc" }] });
  });
}

/** Tournament-wide statistics for the stats/progress module (BLUEPRINT.md §5 P0). */
export async function getTournamentStats(tournamentId: string) {
  const [participantCount, totalMatches, completedMatches] = await Promise.all([
    prisma.participant.count({ where: { tournamentId, status: "APPROVED" } }),
    prisma.match.count({ where: { tournamentId, status: { not: "CANCELLED" } } }),
    prisma.match.count({
      where: { tournamentId, status: { in: ["COMPLETED", "BYE"] } },
    }),
  ]);

  const progressPercent =
    totalMatches === 0 ? 0 : Math.round((completedMatches / totalMatches) * 100);

  return { participantCount, totalMatches, completedMatches, progressPercent };
}
