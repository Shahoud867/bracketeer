import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: Params) {
  const { id } = await params;
  const matches = await prisma.match.findMany({
    where: { tournamentId: id },
    orderBy: [{ round: "asc" }, { position: "asc" }],
    include: {
      participantA: { select: { id: true, displayName: true, seed: true } },
      participantB: { select: { id: true, displayName: true, seed: true } },
      winner: { select: { id: true, displayName: true } },
    },
  });
  return NextResponse.json({ matches });
}
