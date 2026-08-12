import { redirect } from "next/navigation";
import Link from "next/link";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/badge";
import { PlusCircle } from "lucide-react";

export const metadata = { title: "Dashboard" };
export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const session = await auth();
  if (!session?.user) redirect("/login?callbackUrl=/dashboard");

  const isOrganizer = session.user.role === "ORGANIZER" || session.user.role === "ADMIN";

  const [organized, myParticipations] = await Promise.all([
    isOrganizer
      ? prisma.tournament.findMany({
          where: { organizerId: session.user.id },
          orderBy: { createdAt: "desc" },
          include: { _count: { select: { participants: true } } },
        })
      : Promise.resolve([]),
    prisma.participant.findMany({
      where: { userId: session.user.id },
      include: { tournament: true },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Welcome back, {session.user.name}</h1>
          <p className="text-sm text-muted">
            {session.user.role === "ADMIN" ? "Administrator" : isOrganizer ? "Organizer" : "Participant"}{" "}
            account
          </p>
        </div>
        {isOrganizer && (
          <Button asChild>
            <Link href="/tournaments/new">
              <PlusCircle className="size-4" /> New tournament
            </Link>
          </Button>
        )}
      </div>

      {isOrganizer && (
        <section className="mb-10">
          <h2 className="mb-4 text-lg font-semibold">Your tournaments</h2>
          {organized.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center text-muted">
                You haven&apos;t created any tournaments yet.
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {organized.map((t) => (
                <Link key={t.id} href={`/tournaments/${t.slug}/manage`}>
                  <Card className="h-full transition hover:border-brand">
                    <CardHeader>
                      <div className="flex items-center justify-between">
                        <StatusBadge status={t.status} />
                        <span className="text-xs text-muted">{t._count.participants}/{t.maxParticipants}</span>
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
          )}
        </section>
      )}

      <section>
        <h2 className="mb-4 text-lg font-semibold">Your registrations</h2>
        {myParticipations.length === 0 ? (
          <Card>
            <CardContent className="py-10 text-center text-muted">
              You haven&apos;t joined any tournaments yet.{" "}
              <Link href="/tournaments" className="text-brand hover:underline">
                Browse tournaments
              </Link>
              .
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {myParticipations.map((p) => (
              <Link key={p.id} href={`/tournaments/${p.tournament.slug}`}>
                <Card className="h-full transition hover:border-brand">
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <StatusBadge status={p.tournament.status} />
                      <StatusBadge status={p.status} />
                    </div>
                    <CardTitle className="mt-2">{p.tournament.name}</CardTitle>
                  </CardHeader>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
