import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { computeStandings } from "@/lib/bracket-engine/round-robin";

type Params = { params: Promise<{ id: string }> };

/** Round-robin standings table. Returns 404-shaped empty result for other formats. */
export async function GET(_req: NextRequest, { params }: Params) {
  const { id } = await params;
  const tournament = await prisma.tournament.findUnique({ where: { id } });
  if (!tournament || tournament.format !== "ROUND_ROBIN") {
    return NextResponse.json({ standings: [] });
  }

  const [participants, matches] = await Promise.all([
    prisma.participant.findMany({ where: { tournamentId: id, status: "APPROVED" } }),
    prisma.match.findMany({
      where: { tournamentId: id, status: "COMPLETED" },
    }),
  ]);

  const completed = matches
    .filter((m) => m.participantAId && m.participantBId && m.scoreA !== null && m.scoreB !== null)
    .map((m) => ({
      participantAId: m.participantAId as string,
      participantBId: m.participantBId as string,
      scoreA: m.scoreA as number,
      scoreB: m.scoreB as number,
    }));

  const standings = computeStandings(
    participants.map((p) => ({ id: p.id })),
    completed,
    { win: tournament.winPoints, draw: tournament.drawPoints, loss: tournament.lossPoints }
  );

  const byId = new Map(participants.map((p) => [p.id, p]));
  const enriched = standings.map((row) => ({
    ...row,
    displayName: byId.get(row.participantId)?.displayName ?? "Unknown",
  }));

  return NextResponse.json({ standings: enriched });
}
