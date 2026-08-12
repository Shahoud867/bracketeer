import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireTournamentOrganizer, requireUser, toApiError } from "@/lib/authz";
import { addParticipantSchema } from "@/lib/validation";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: Params) {
  const { id } = await params;
  const participants = await prisma.participant.findMany({
    where: { tournamentId: id },
    orderBy: [{ seed: "asc" }, { createdAt: "asc" }],
    include: { user: { select: { id: true, name: true, avatarUrl: true } } },
  });
  return NextResponse.json({ participants });
}

/**
 * Two entry points share this route:
 *  - Self-registration: an authenticated user registers themself for the tournament.
 *  - Organizer add: the organizer adds a participant on someone's behalf (or a
 *    placeholder team with no linked user account).
 */
export async function POST(req: NextRequest, { params }: Params) {
  try {
    const { id } = await params;
    const user = await requireUser();

    const tournament = await prisma.tournament.findUnique({ where: { id } });
    if (!tournament) {
      return NextResponse.json({ error: "Tournament not found" }, { status: 404 });
    }

    const body = await req.json().catch(() => ({}));
    const isOrganizerAdd = body?.displayName !== undefined;

    if (isOrganizerAdd) {
      await requireTournamentOrganizer(id);
      const parsed = addParticipantSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: "Invalid participant" }, { status: 400 });
      }
      const count = await prisma.participant.count({ where: { tournamentId: id } });
      if (count >= tournament.maxParticipants) {
        return NextResponse.json({ error: "Tournament is full" }, { status: 409 });
      }
      const participant = await prisma.participant.create({
        data: {
          tournamentId: id,
          displayName: parsed.data.displayName,
          userId: parsed.data.userId || null,
          status: "APPROVED",
        },
      });
      return NextResponse.json({ participant }, { status: 201 });
    }

    // Self-registration
    if (tournament.status !== "REGISTRATION_OPEN") {
      return NextResponse.json(
        { error: "Registration is not currently open for this tournament" },
        { status: 409 }
      );
    }
    const existing = await prisma.participant.findFirst({
      where: { tournamentId: id, userId: user.id },
    });
    if (existing) {
      return NextResponse.json(
        { error: "You are already registered for this tournament" },
        { status: 409 }
      );
    }
    const count = await prisma.participant.count({ where: { tournamentId: id } });
    if (count >= tournament.maxParticipants) {
      return NextResponse.json({ error: "Tournament is full" }, { status: 409 });
    }

    const participant = await prisma.participant.create({
      data: {
        tournamentId: id,
        userId: user.id,
        displayName: user.name ?? "Participant",
        status: tournament.requiresApproval ? "PENDING" : "APPROVED",
      },
    });
    return NextResponse.json({ participant }, { status: 201 });
  } catch (err) {
    const { status, message } = toApiError(err);
    return NextResponse.json({ error: message }, { status });
  }
}
