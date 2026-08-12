import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser, toApiError } from "@/lib/authz";
import { createPredictionSchema } from "@/lib/validation";
import { AuthzError } from "@/lib/authz";

export async function GET(req: NextRequest) {
  try {
    const user = await requireUser();
    const { searchParams } = new URL(req.url);
    const tournamentId = searchParams.get("tournamentId");
    const predictions = await prisma.prediction.findMany({
      where: {
        userId: user.id,
        ...(tournamentId ? { match: { tournamentId } } : {}),
      },
      include: { match: true },
    });
    return NextResponse.json({ predictions });
  } catch (err) {
    const { status, message } = toApiError(err);
    return NextResponse.json({ error: message }, { status });
  }
}

/**
 * Predict a match's winner. Restrictions (BLUEPRINT.md §5, original module 2.7):
 *  - Only SCHEDULED matches can be predicted (no predicting after it starts/completes).
 *  - Duplicate prevention is enforced both here and by a DB unique constraint
 *    (userId, matchId) — belt and suspenders, since a race between two requests
 *    could otherwise slip past an application-level check alone.
 */
export async function POST(req: NextRequest) {
  try {
    const user = await requireUser();
    const body = await req.json().catch(() => null);
    const parsed = createPredictionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid prediction" }, { status: 400 });
    }

    const match = await prisma.match.findUnique({ where: { id: parsed.data.matchId } });
    if (!match) return NextResponse.json({ error: "Match not found" }, { status: 404 });
    if (match.status !== "SCHEDULED") {
      return NextResponse.json(
        { error: "Predictions are only allowed on scheduled matches" },
        { status: 409 }
      );
    }
    if (
      parsed.data.predictedWinnerId !== match.participantAId &&
      parsed.data.predictedWinnerId !== match.participantBId
    ) {
      return NextResponse.json(
        { error: "Predicted winner must be one of the match participants" },
        { status: 400 }
      );
    }

    try {
      const prediction = await prisma.prediction.create({
        data: {
          userId: user.id,
          matchId: parsed.data.matchId,
          predictedWinnerId: parsed.data.predictedWinnerId,
        },
      });
      return NextResponse.json({ prediction }, { status: 201 });
    } catch (e: unknown) {
      if (
        e &&
        typeof e === "object" &&
        "code" in e &&
        (e as { code?: string }).code === "P2002"
      ) {
        return NextResponse.json(
          { error: "You've already predicted this match" },
          { status: 409 }
        );
      }
      throw e;
    }
  } catch (err) {
    if (err instanceof AuthzError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    const { status, message } = toApiError(err);
    return NextResponse.json({ error: message }, { status });
  }
}
