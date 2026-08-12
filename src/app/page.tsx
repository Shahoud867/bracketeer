import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Trophy, Users, BarChart3, Bell, Swords, ShieldCheck } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { StatusBadge } from "@/components/ui/badge";

export const dynamic = "force-dynamic";

async function getFeaturedTournaments() {
  // The marketing homepage should stay up even if the database is unreachable
  // (e.g. no production Postgres connected yet) — degrade to an empty list instead
  // of crashing the whole page. DB-backed pages elsewhere still surface real errors.
  try {
    return await prisma.tournament.findMany({
      where: { isPublic: true, status: { in: ["REGISTRATION_OPEN", "IN_PROGRESS"] } },
      orderBy: { createdAt: "desc" },
      take: 3,
      include: { _count: { select: { participants: true } } },
    });
  } catch {
    return [];
  }
}

export default async function HomePage() {
  const featured = await getFeaturedTournaments();

  return (
    <div>
      <section className="mx-auto max-w-6xl px-4 pb-16 pt-20 text-center">
        <span className="inline-flex items-center gap-2 rounded-full bg-brand-soft px-3 py-1 text-xs font-medium text-brand">
          <Trophy className="size-3.5" /> Single Elimination & Round Robin
        </span>
        <h1 className="mx-auto mt-6 max-w-3xl text-4xl font-bold tracking-tight sm:text-5xl">
          Run tournaments that feel effortless — for you and everyone watching.
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-lg text-muted">
          Create a bracket, add participants, and let Bracketeer handle scheduling,
          progression, live standings, and predictions.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Button size="lg" asChild>
            <Link href="/register">Start organizing — it&apos;s free</Link>
          </Button>
          <Button size="lg" variant="secondary" asChild>
            <Link href="/tournaments">Browse tournaments</Link>
          </Button>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-20">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[
            { icon: Swords, title: "Dynamic brackets", desc: "Automatic seeding, byes, and progression the moment a score is entered." },
            { icon: Users, title: "Participant management", desc: "Self-registration or organizer-managed rosters, with approval workflows." },
            { icon: BarChart3, title: "Live stats", desc: "Progress bars, standings, and a champion announcement the moment it's decided." },
            { icon: Trophy, title: "Predictions", desc: "Everyone can call the winner before a match starts — duplicates blocked." },
            { icon: Bell, title: "Notifications", desc: "Schedule, start, and end alerts, plus organizer announcements." },
            { icon: ShieldCheck, title: "Role-based access", desc: "Organizers control their tournaments; participants see exactly what they need." },
          ].map((f) => (
            <Card key={f.title}>
              <CardHeader>
                <span className="grid size-9 place-items-center rounded-lg bg-brand-soft text-brand">
                  <f.icon className="size-4.5" />
                </span>
                <CardTitle className="mt-2">{f.title}</CardTitle>
                <CardDescription>{f.desc}</CardDescription>
              </CardHeader>
            </Card>
          ))}
        </div>
      </section>

      {featured.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 pb-24">
          <div className="mb-6 flex items-center justify-between">
            <h2 className="text-2xl font-semibold">Happening now</h2>
            <Link href="/tournaments" className="text-sm text-brand hover:underline">
              View all →
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((t) => (
              <Link key={t.id} href={`/tournaments/${t.slug}`}>
                <Card className="h-full transition hover:border-brand">
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <StatusBadge status={t.status} />
                      <span className="text-xs text-muted">
                        {t._count.participants}/{t.maxParticipants} players
                      </span>
                    </div>
                    <CardTitle className="mt-2">{t.name}</CardTitle>
                    <CardDescription>
                      {t.format === "SINGLE_ELIMINATION" ? "Single Elimination" : "Round Robin"}
                    </CardDescription>
                  </CardHeader>
                </Card>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
