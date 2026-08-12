import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { auth } from "@/auth";
import { ManageDashboard } from "@/components/tournament/manage-dashboard";

type Props = { params: Promise<{ slug: string }> };

export default async function ManageTournamentPage({ params }: Props) {
  const { slug } = await params;
  const session = await auth();
  if (!session?.user) redirect(`/login?callbackUrl=/tournaments/${slug}/manage`);

  const tournament = await prisma.tournament.findUnique({ where: { slug } });
  if (!tournament) notFound();

  const isOwner = tournament.organizerId === session.user.id || session.user.role === "ADMIN";
  if (!isOwner) redirect(`/tournaments/${slug}`);

  return <ManageDashboard tournament={tournament} />;
}
