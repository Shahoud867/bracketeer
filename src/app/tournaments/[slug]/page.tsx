import { notFound } from "next/navigation";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { auth } from "@/auth";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { BracketView } from "@/components/tournament/bracket-view";
import { StandingsTable } from "@/components/tournament/standings-table";
import { StatsBar } from "@/components/tournament/stats-bar";
import { RegisterButton } from "@/components/tournament/register-button";
import { Users, Calendar, Settings } from "lucide-react";
import { formatDate } from "@/lib/utils";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const t = await prisma.tournament.findUnique({ where: { slug }, select: { name: true } });
  return { title: t?.name ?? "Tournament" };
}

export default async function TournamentDetailPage({ params }: Props) {
  const { slug } = await params;
  const session = await auth();

  const tournament = await prisma.tournament.findUnique({
    where: { slug },
    include: {
      organizer: { select: { id: true, name: true } },
      participants: {
        where: { status: "APPROVED" },
        orderBy: { seed: "asc" },
        include: { user: { select: { id: true } } },
      },
      _count: { select: { participants: true } },
    },
  });

  if (!tournament || (!tournament.isPublic && tournament.organizerId !== session?.user?.id)) {
    notFound();
  }

  const isOrganizer = session?.user?.id === tournament.organizerId || session?.user?.role === "ADMIN";
  const alreadyRegistered = tournament.participants.some((p) => p.user?.id === session?.user?.id);

  let champion: string | null = null;
  if (tournament.status === "COMPLETED" && tournament.format === "SINGLE_ELIMINATION") {
    const finalMatch = await prisma.match.findFirst({
      where: { tournamentId: tournament.id },
      orderBy: { round: "desc" },
      include: { winner: { select: { displayName: true } } },
    });
    champion = finalMatch?.winner?.displayName ?? null;
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2">
            <StatusBadge status={tournament.status} />
            <span className="text-xs text-muted">
              {tournament.format === "SINGLE_ELIMINATION" ? "Single Elimination" : "Round Robin"}
            </span>
          </div>
          <h1 className="text-3xl font-bold">{tournament.name}</h1>
          {tournament.description && <p className="mt-2 max-w-2xl text-muted">{tournament.description}</p>}
          <div className="mt-3 flex flex-wrap gap-4 text-sm text-muted">
            <span className="flex items-center gap-1.5">
              <Users className="size-4" /> {tournament._count.participants}/{tournament.maxParticipants}{" "}
              participants
            </span>
            <span className="flex items-center gap-1.5">
              <Calendar className="size-4" /> Organized by {tournament.organizer.name}
            </span>
            {tournament.startsAt && (
              <span>Started {formatDate(tournament.startsAt)}</span>
            )}
          </div>
        </div>
        <div className="flex shrink-0 gap-2">
          {isOrganizer && (
            <Button variant="secondary" asChild>
              <Link href={`/tournaments/${tournament.slug}/manage`}>
                <Settings className="size-4" /> Manage
              </Link>
            </Button>
          )}
          {!isOrganizer && (
            <RegisterButton
              tournamentId={tournament.id}
              status={tournament.status}
              isAuthenticated={!!session}
              alreadyRegistered={alreadyRegistered}
              full={tournament._count.participants >= tournament.maxParticipants}
            />
          )}
        </div>
      </div>

      <div className="mb-8">
        <StatsBar tournamentId={tournament.id} />
      </div>

      <section>
        <h2 className="mb-4 text-xl font-semibold">
          {tournament.format === "SINGLE_ELIMINATION" ? "Bracket" : "Standings"}
        </h2>
        {tournament.format === "SINGLE_ELIMINATION" ? (
          <BracketView tournamentId={tournament.id} champion={champion} />
        ) : (
          <>
            <StandingsTable tournamentId={tournament.id} />
            <div className="mt-8">
              <h3 className="mb-3 text-lg font-semibold">Matches</h3>
              <BracketView tournamentId={tournament.id} />
            </div>
          </>
        )}
      </section>

      <section className="mt-10">
        <h2 className="mb-4 text-xl font-semibold">Participants</h2>
        {tournament.participants.length === 0 ? (
          <p className="text-muted">No participants yet.</p>
        ) : (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
            {tournament.participants.map((p) => (
              <div
                key={p.id}
                className="flex items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-sm"
              >
                {p.seed && <span className="text-xs text-muted">#{p.seed}</span>}
                {p.displayName}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
