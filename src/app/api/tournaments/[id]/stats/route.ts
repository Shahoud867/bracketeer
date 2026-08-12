import { NextRequest, NextResponse } from "next/server";
import { getTournamentStats } from "@/lib/services/bracket";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: Params) {
  const { id } = await params;
  const stats = await getTournamentStats(id);
  return NextResponse.json({ stats });
}
