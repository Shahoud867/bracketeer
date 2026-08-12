import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireTournamentOrganizer, toApiError } from "@/lib/authz";
import { enterScoreSchema } from "@/lib/validation";
import { enterMatchScore } from "@/lib/services/matches";

type Params = { params: Promise<{ id: string }> };

export async function POST(req: NextRequest, { params }: Params) {
  try {
    const { id } = await params;
    const match = await prisma.match.findUnique({ where: { id } });
    if (!match) return NextResponse.json({ error: "Match not found" }, { status: 404 });

    const user = await requireTournamentOrganizer(match.tournamentId);

    const body = await req.json().catch(() => null);
    const parsed = enterScoreSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid score" }, { status: 400 });
    }

    const result = await enterMatchScore({
      matchId: id,
      scoreA: parsed.data.scoreA,
      scoreB: parsed.data.scoreB,
      actorId: user.id,
    });

    return NextResponse.json(result);
  } catch (err) {
    const { status, message } = toApiError(err);
    return NextResponse.json({ error: message }, { status });
  }
}
