import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireTournamentOrganizer, requireUser, toApiError, AuthzError } from "@/lib/authz";
import { z } from "zod";

type Params = { params: Promise<{ id: string; participantId: string }> };

const patchSchema = z.object({
  status: z.enum(["APPROVED", "REJECTED", "WITHDRAWN"]).optional(),
  seed: z.number().int().min(1).optional(),
});

export async function PATCH(req: NextRequest, { params }: Params) {
  try {
    const { id, participantId } = await params;
    await requireTournamentOrganizer(id);
    const body = await req.json().catch(() => null);
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid update" }, { status: 400 });
    }
    const participant = await prisma.participant.update({
      where: { id: participantId },
      data: parsed.data,
    });
    return NextResponse.json({ participant });
  } catch (err) {
    const { status, message } = toApiError(err);
    return NextResponse.json({ error: message }, { status });
  }
}

/** Organizer removes a participant, or a participant withdraws themself. */
export async function DELETE(_req: NextRequest, { params }: Params) {
  try {
    const { id, participantId } = await params;
    const user = await requireUser();

    const participant = await prisma.participant.findUnique({ where: { id: participantId } });
    if (!participant || participant.tournamentId !== id) {
      return NextResponse.json({ error: "Participant not found" }, { status: 404 });
    }

    const isSelf = participant.userId === user.id;
    if (!isSelf) {
      await requireTournamentOrganizer(id);
    }

    const matchCount = await prisma.match.count({ where: { tournamentId: id } });
    if (matchCount > 0) {
      // Bracket already generated — don't silently orphan matches. Mark withdrawn instead.
      await prisma.participant.update({
        where: { id: participantId },
        data: { status: "WITHDRAWN" },
      });
      return NextResponse.json({ ok: true, withdrawn: true });
    }

    await prisma.participant.delete({ where: { id: participantId } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AuthzError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    const { status, message } = toApiError(err);
    return NextResponse.json({ error: message }, { status });
  }
}
