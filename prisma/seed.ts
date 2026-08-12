import { PrismaClient, Role, TournamentFormat, TournamentStatus } from "@prisma/client";
import bcrypt from "bcryptjs";
import { generateSingleElimination, totalRoundsFor, nextMatchSlot } from "../src/lib/bracket-engine/single-elimination";

const prisma = new PrismaClient();

async function main() {
  const adminEmail = process.env.SEED_ADMIN_EMAIL ?? "admin@bracketeer.local";
  const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? "ChangeMe123!";

  const passwordHash = await bcrypt.hash(adminPassword, 12);

  await prisma.user.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      name: "Bracketeer Admin",
      email: adminEmail,
      passwordHash,
      role: Role.ADMIN,
    },
  });

  const organizer = await prisma.user.upsert({
    where: { email: "organizer@bracketeer.local" },
    update: {},
    create: {
      name: "Alex Organizer",
      email: "organizer@bracketeer.local",
      passwordHash: await bcrypt.hash("Organizer123!", 12),
      role: Role.ORGANIZER,
    },
  });

  const participantNames = [
    "Jordan Blake",
    "Sam Rivera",
    "Casey Kim",
    "Taylor Nguyen",
    "Morgan Diaz",
    "Riley Chen",
    "Avery Patel",
    "Quinn Okafor",
  ];

  const participants = [];
  for (const name of participantNames) {
    const email = `${name.toLowerCase().replace(/\s+/g, ".")}@bracketeer.local`;
    const user = await prisma.user.upsert({
      where: { email },
      update: {},
      create: {
        name,
        email,
        passwordHash: await bcrypt.hash("Password123!", 12),
        role: Role.PARTICIPANT,
      },
    });
    participants.push(user);
  }

  // --- Demo tournament: Single Elimination, in progress ---
  const tournament = await prisma.tournament.upsert({
    where: { slug: "summer-showdown-2026" },
    update: {},
    create: {
      name: "Summer Showdown 2026",
      slug: "summer-showdown-2026",
      description:
        "A demo single-elimination tournament seeded for local development and screenshots.",
      format: TournamentFormat.SINGLE_ELIMINATION,
      status: TournamentStatus.IN_PROGRESS,
      maxParticipants: 8,
      isPublic: true,
      organizerId: organizer.id,
      startsAt: new Date(),
    },
  });

  const existingParticipants = await prisma.participant.findMany({
    where: { tournamentId: tournament.id },
  });

  let tournamentParticipants = existingParticipants;
  if (existingParticipants.length === 0) {
    tournamentParticipants = await Promise.all(
      participants.map((user, i) =>
        prisma.participant.create({
          data: {
            tournamentId: tournament.id,
            userId: user.id,
            displayName: user.name,
            seed: i + 1,
          },
        })
      )
    );
  }

  const existingMatches = await prisma.match.count({
    where: { tournamentId: tournament.id },
  });

  if (existingMatches === 0) {
    const generated = generateSingleElimination(
      tournamentParticipants.map((p) => ({ id: p.id, seed: p.seed }))
    );
    const totalRounds = totalRoundsFor(tournamentParticipants.length);

    const created = new Map<string, string>(); // "round-position" -> match id
    for (const m of generated) {
      const match = await prisma.match.create({
        data: {
          tournamentId: tournament.id,
          round: m.round,
          position: m.position,
          participantAId: m.participantAId,
          participantBId: m.participantBId,
          status: m.isBye ? "BYE" : "SCHEDULED",
          winnerId: m.isBye ? m.participantAId ?? m.participantBId : null,
        },
      });
      created.set(`${m.round}-${m.position}`, match.id);
    }

    // Wire up nextMatchId links
    for (const m of generated) {
      const next = nextMatchSlot(m.round, m.position, totalRounds);
      if (!next) continue;
      const thisId = created.get(`${m.round}-${m.position}`);
      const nextId = created.get(`${next.round}-${next.position}`);
      if (thisId && nextId) {
        await prisma.match.update({
          where: { id: thisId },
          data: { nextMatchId: nextId, nextMatchSlot: next.slot },
        });
      }
    }
  }

  console.log("Seed complete:");
  console.log(`  Admin:      ${adminEmail} / ${adminPassword}`);
  console.log(`  Organizer:  organizer@bracketeer.local / Organizer123!`);
  console.log(`  Participant: jordan.blake@bracketeer.local / Password123!  (and 7 more)`);
  console.log(`  Tournament: /tournaments/${tournament.slug}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
