import { NextRequest, NextResponse } from "next/server";
import { requireTournamentOrganizer, toApiError } from "@/lib/authz";
import { generateBracketForTournament } from "@/lib/services/bracket";

type Params = { params: Promise<{ id: string }> };

export async function POST(_req: NextRequest, { params }: Params) {
  try {
    const { id } = await params;
    const user = await requireTournamentOrganizer(id);
    const matches = await generateBracketForTournament(id, user.id);
    return NextResponse.json({ matches }, { status: 201 });
  } catch (err) {
    const { status, message } = toApiError(err);
    return NextResponse.json({ error: message }, { status });
  }
}
