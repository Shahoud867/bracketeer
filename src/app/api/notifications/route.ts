import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireTournamentOrganizer, requireUser, toApiError } from "@/lib/authz";
import { createNotificationSchema } from "@/lib/validation";

/**
 * Lists notifications relevant to the current user: direct notifications, plus
 * broadcast notifications for tournaments they participate in. Auto-expiry
 * (module 2.8 in the original spec) is enforced by filtering out expired rows —
 * expired notifications are lazily pruned rather than needing a cron job.
 */
export async function GET() {
  try {
    const user = await requireUser();
    const now = new Date();

    const tournamentIds = (
      await prisma.participant.findMany({
        where: { userId: user.id },
        select: { tournamentId: true },
      })
    ).map((p) => p.tournamentId);

    const notifications = await prisma.notification.findMany({
      where: {
        AND: [
          { OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] },
          {
            OR: [
              { recipientId: user.id },
              { AND: [{ recipientId: null }, { tournamentId: { in: tournamentIds } }] },
              { AND: [{ recipientId: null }, { tournamentId: null }] },
            ],
          },
        ],
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    });

    return NextResponse.json({ notifications });
  } catch (err) {
    const { status, message } = toApiError(err);
    return NextResponse.json({ error: message }, { status });
  }
}

/** Organizer-authored custom announcements (module 2.8.1.2 in the original spec). */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const parsed = createNotificationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid notification" }, { status: 400 });
    }

    if (parsed.data.tournamentId) {
      await requireTournamentOrganizer(parsed.data.tournamentId);
    } else {
      await requireUser();
    }

    const notification = await prisma.notification.create({
      data: {
        type: "ORGANIZER_ANNOUNCEMENT",
        title: parsed.data.title,
        body: parsed.data.body,
        tournamentId: parsed.data.tournamentId || null,
        expiresAt: parsed.data.expiresAt ?? null,
      },
    });

    return NextResponse.json({ notification }, { status: 201 });
  } catch (err) {
    const { status, message } = toApiError(err);
    return NextResponse.json({ error: message }, { status });
  }
}
