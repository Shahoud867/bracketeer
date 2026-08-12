import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { generateBracketForTournament } from "@/lib/services/bracket";
import { enterMatchScore } from "@/lib/services/matches";

/**
 * Integration tests against the real local Postgres (docker-compose) — these exercise
 * the transactional progression logic end-to-end, which the pure bracket-engine unit
 * tests intentionally can't cover (DB writes, audit log, tournament-completion,
 * champion determination). Skipped automatically if DATABASE_URL isn't reachable
 * (e.g. in a CI job that hasn't started the db service).
 */
const prisma = new PrismaClient();
let dbAvailable = true;

beforeAll(async () => {
  try {
    await prisma.$connect();
  } catch {
    dbAvailable = false;
  }
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe.skipIf(!dbAvailable)("bracket + match services (integration)", () => {
  it("runs a 4-participant single-elimination tournament to a champion", async () => {
    const organizer = await prisma.user.create({
      data: {
        name: "Test Organizer",
        email: `organizer-${Date.now()}@test.local`,
        passwordHash: await bcrypt.hash("x", 4),
        role: "ORGANIZER",
      },
    });

    const tournament = await prisma.tournament.create({
      data: {
        name: "Integration Test Cup",
        slug: `integration-test-cup-${Date.now()}`,
        format: "SINGLE_ELIMINATION",
        maxParticipants: 4,
        organizerId: organizer.id,
        status: "REGISTRATION_CLOSED",
      },
    });

    const names = ["A", "B", "C", "D"];
    for (let i = 0; i < names.length; i++) {
      await prisma.participant.create({
        data: {
          tournamentId: tournament.id,
          displayName: names[i],
          seed: i + 1,
          status: "APPROVED",
        },
      });
    }

    await generateBracketForTournament(tournament.id, organizer.id);

    const round1 = await prisma.match.findMany({
      where: { tournamentId: tournament.id, round: 1 },
      orderBy: { position: "asc" },
    });
    expect(round1).toHaveLength(2);

    for (const m of round1) {
      await enterMatchScore({
        matchId: m.id,
        scoreA: 2,
        scoreB: 0,
        actorId: organizer.id,
      });
    }

    const final = await prisma.match.findFirst({
      where: { tournamentId: tournament.id, round: 2 },
    });
    expect(final?.participantAId).toBeTruthy();
    expect(final?.participantBId).toBeTruthy();

    const result = await enterMatchScore({
      matchId: final!.id,
      scoreA: 1,
      scoreB: 0,
      actorId: organizer.id,
    });
    expect(result.championId).toBeTruthy();

    const finished = await prisma.tournament.findUnique({ where: { id: tournament.id } });
    expect(finished?.status).toBe("COMPLETED");

    // cleanup — audit log rows reference the actor with a restrictive FK
    // (intentional: you shouldn't be able to delete a user with an audit trail),
    // so tests must clear them explicitly rather than relying on cascade.
    await prisma.auditLog.deleteMany({ where: { actorId: organizer.id } });
    await prisma.tournament.delete({ where: { id: tournament.id } });
    await prisma.user.delete({ where: { id: organizer.id } });
  });

  it("refuses to generate a bracket twice", async () => {
    const organizer = await prisma.user.create({
      data: {
        name: "Test Organizer 2",
        email: `organizer2-${Date.now()}@test.local`,
        passwordHash: await bcrypt.hash("x", 4),
        role: "ORGANIZER",
      },
    });
    const tournament = await prisma.tournament.create({
      data: {
        name: "Double Generate Test",
        slug: `double-generate-${Date.now()}`,
        format: "ROUND_ROBIN",
        maxParticipants: 3,
        organizerId: organizer.id,
      },
    });
    for (const name of ["X", "Y", "Z"]) {
      await prisma.participant.create({
        data: { tournamentId: tournament.id, displayName: name, status: "APPROVED" },
      });
    }

    await generateBracketForTournament(tournament.id, organizer.id);
    await expect(generateBracketForTournament(tournament.id, organizer.id)).rejects.toThrow();

    await prisma.auditLog.deleteMany({ where: { actorId: organizer.id } });
    await prisma.tournament.delete({ where: { id: tournament.id } });
    await prisma.user.delete({ where: { id: organizer.id } });
  });
});
