import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

export class AuthzError extends Error {
  status: number;
  constructor(message: string, status = 403) {
    super(message);
    this.status = status;
  }
}

/** Throws 401 if there is no logged-in user; otherwise returns the session user. */
export async function requireUser() {
  const session = await auth();
  if (!session?.user) throw new AuthzError("Authentication required", 401);
  return session.user;
}

/** Throws 403 unless the current user has one of the given roles. */
export async function requireRole(...roles: Array<"PARTICIPANT" | "ORGANIZER" | "ADMIN">) {
  const user = await requireUser();
  if (!roles.includes(user.role)) {
    throw new AuthzError(`Requires role: ${roles.join(" or ")}`, 403);
  }
  return user;
}

/**
 * Throws 403 unless the current user organizes the given tournament (or is an admin).
 * This is the resource-level check referenced in BLUEPRINT.md §8 — never trust a
 * client-submitted role/ownership claim.
 */
export async function requireTournamentOrganizer(tournamentId: string) {
  const user = await requireUser();
  if (user.role === "ADMIN") return user;

  const tournament = await prisma.tournament.findUnique({
    where: { id: tournamentId },
    select: { organizerId: true },
  });
  if (!tournament) throw new AuthzError("Tournament not found", 404);
  if (tournament.organizerId !== user.id) {
    throw new AuthzError("Only the organizing user can perform this action", 403);
  }
  return user;
}

export function toApiError(err: unknown): { status: number; message: string } {
  if (err instanceof AuthzError) return { status: err.status, message: err.message };
  if (err instanceof Error) return { status: 400, message: err.message };
  return { status: 500, message: "Unexpected error" };
}
