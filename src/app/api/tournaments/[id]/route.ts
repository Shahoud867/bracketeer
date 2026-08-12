import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireTournamentOrganizer, toApiError } from "@/lib/authz";
import { updateTournamentStatusSchema } from "@/lib/validation";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: Params) {
  const { id } = await params;
  const tournament = await prisma.tournament.findFirst({
    where: { OR: [{ id }, { slug: id }] },
    include: {
      organizer: { select: { id: true, name: true } },
      participants: { orderBy: { seed: "asc" } },
      _count: { select: { participants: true, matches: true } },
    },
  });
  if (!tournament) {
    return NextResponse.json({ error: "Tournament not found" }, { status: 404 });
  }
  return NextResponse.json({ tournament });
}

export async function PATCH(req: NextRequest, { params }: Params) {
  try {
    const { id } = await params;
    await requireTournamentOrganizer(id);
    const body = await req.json().catch(() => null);
    const parsed = updateTournamentStatusSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid status" }, { status: 400 });
    }
    const tournament = await prisma.tournament.update({
      where: { id },
      data: { status: parsed.data.status },
    });
    return NextResponse.json({ tournament });
  } catch (err) {
    const { status, message } = toApiError(err);
    return NextResponse.json({ error: message }, { status });
  }
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  try {
    const { id } = await params;
    await requireTournamentOrganizer(id);
    await prisma.tournament.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    const { status, message } = toApiError(err);
    return NextResponse.json({ error: message }, { status });
  }
}
