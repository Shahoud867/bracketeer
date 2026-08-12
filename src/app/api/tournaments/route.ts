import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole, toApiError } from "@/lib/authz";
import { createTournamentSchema } from "@/lib/validation";
import { slugify, withRandomSuffix } from "@/lib/slug";

/** Public tournament discovery: search, filter by format/status, pagination. */
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q")?.trim();
  const format = searchParams.get("format");
  const status = searchParams.get("status");
  const page = Math.max(1, Number(searchParams.get("page") ?? 1));
  const pageSize = 12;

  const where = {
    isPublic: true,
    ...(q ? { name: { contains: q, mode: "insensitive" as const } } : {}),
    ...(format ? { format: format as "SINGLE_ELIMINATION" | "ROUND_ROBIN" } : {}),
    ...(status
      ? { status: status as "DRAFT" | "REGISTRATION_OPEN" | "REGISTRATION_CLOSED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED" }
      : { status: { not: "DRAFT" as const } }),
  };

  const [tournaments, total] = await Promise.all([
    prisma.tournament.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        organizer: { select: { name: true } },
        _count: { select: { participants: true } },
      },
    }),
    prisma.tournament.count({ where }),
  ]);

  return NextResponse.json({ tournaments, total, page, pageSize });
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireRole("ORGANIZER", "ADMIN");
    const body = await req.json().catch(() => null);
    const parsed = createTournamentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid input" },
        { status: 400 }
      );
    }

    const base = slugify(parsed.data.name) || "tournament";
    let slug = base;
    let attempt = 0;
    while (await prisma.tournament.findUnique({ where: { slug } })) {
      slug = withRandomSuffix(base);
      attempt++;
      if (attempt > 5) break;
    }

    const tournament = await prisma.tournament.create({
      data: {
        ...parsed.data,
        description: parsed.data.description || null,
        slug,
        organizerId: user.id,
        status: "DRAFT",
      },
    });

    return NextResponse.json({ tournament }, { status: 201 });
  } catch (err) {
    const { status, message } = toApiError(err);
    return NextResponse.json({ error: message }, { status });
  }
}
