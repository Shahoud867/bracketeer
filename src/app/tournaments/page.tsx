import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { Card, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Trophy, Users } from "lucide-react";

export const metadata = { title: "Tournaments" };
export const dynamic = "force-dynamic";

type SearchParams = Promise<{ q?: string; format?: string; status?: string }>;

export default async function TournamentsPage({ searchParams }: { searchParams: SearchParams }) {
  const { q, format, status } = await searchParams;

  const tournaments = await prisma.tournament.findMany({
    where: {
      isPublic: true,
      ...(q ? { name: { contains: q, mode: "insensitive" } } : {}),
      ...(format ? { format: format as "SINGLE_ELIMINATION" | "ROUND_ROBIN" } : {}),
      status: status
        ? (status as "REGISTRATION_OPEN" | "IN_PROGRESS" | "COMPLETED")
        : { not: "DRAFT" },
    },
    orderBy: { createdAt: "desc" },
    include: { organizer: { select: { name: true } }, _count: { select: { participants: true } } },
    take: 30,
  });

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Tournaments</h1>
          <p className="text-sm text-muted">Discover and follow public tournaments.</p>
        </div>
        <form className="flex flex-wrap gap-2" action="/tournaments">
          <Input name="q" placeholder="Search tournaments…" defaultValue={q} className="w-56" />
          <select
            name="format"
            defaultValue={format ?? ""}
            className="h-10 rounded-lg border border-border bg-surface px-3 text-sm"
          >
            <option value="">All formats</option>
            <option value="SINGLE_ELIMINATION">Single Elimination</option>
            <option value="ROUND_ROBIN">Round Robin</option>
          </select>
          <select
            name="status"
            defaultValue={status ?? ""}
            className="h-10 rounded-lg border border-border bg-surface px-3 text-sm"
          >
            <option value="">All statuses</option>
            <option value="REGISTRATION_OPEN">Registration open</option>
            <option value="IN_PROGRESS">In progress</option>
            <option value="COMPLETED">Completed</option>
          </select>
        </form>
      </div>

      {tournaments.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border py-20 text-center">
          <Trophy className="mx-auto mb-3 size-8 text-muted" />
          <p className="font-medium">No tournaments match your filters</p>
          <p className="text-sm text-muted">Try clearing search or check back later.</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {tournaments.map((t) => (
            <Link key={t.id} href={`/tournaments/${t.slug}`}>
              <Card className="h-full transition hover:border-brand hover:shadow-md">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <StatusBadge status={t.status} />
                    <span className="flex items-center gap-1 text-xs text-muted">
                      <Users className="size-3.5" />
                      {t._count.participants}/{t.maxParticipants}
                    </span>
                  </div>
                  <CardTitle className="mt-2">{t.name}</CardTitle>
                  <CardDescription>
                    {t.format === "SINGLE_ELIMINATION" ? "Single Elimination" : "Round Robin"} ·
                    {" "}Organized by {t.organizer.name}
                  </CardDescription>
                </CardHeader>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
