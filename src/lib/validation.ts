import { z } from "zod";

/**
 * Shared Zod schemas — used by both client-side forms and server route handlers so
 * there is exactly one definition of "valid" for each shape (BLUEPRINT.md §6, §8).
 */

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(72, "Password must be at most 72 characters"),
  // Self-service organizer signup — see BLUEPRINT.md §4: unlike the original desktop
  // app's presumably pre-provisioned Organizer accounts, a public product needs anyone
  // to be able to start organizing tournaments without manual admin approval.
  asOrganizer: z.boolean().optional().default(false),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1, "Password is required"),
});

export const tournamentFormatSchema = z.enum(["SINGLE_ELIMINATION", "ROUND_ROBIN"]);

export const createTournamentSchema = z.object({
  name: z.string().trim().min(3).max(120),
  description: z.string().trim().max(2000).optional().or(z.literal("")),
  format: tournamentFormatSchema,
  maxParticipants: z.coerce.number().int().min(2).max(256),
  isPublic: z.boolean().default(true),
  requiresApproval: z.boolean().default(false),
  registrationOpensAt: z.coerce.date().optional().nullable(),
  registrationClosesAt: z.coerce.date().optional().nullable(),
  startsAt: z.coerce.date().optional().nullable(),
  winPoints: z.coerce.number().int().min(0).max(100).default(3),
  drawPoints: z.coerce.number().int().min(0).max(100).default(1),
  lossPoints: z.coerce.number().int().min(0).max(100).default(0),
});

export const updateTournamentStatusSchema = z.object({
  status: z.enum([
    "DRAFT",
    "REGISTRATION_OPEN",
    "REGISTRATION_CLOSED",
    "IN_PROGRESS",
    "COMPLETED",
    "CANCELLED",
  ]),
});

export const addParticipantSchema = z.object({
  displayName: z.string().trim().min(1).max(80),
  userId: z.string().optional(),
});

export const enterScoreSchema = z.object({
  scoreA: z.coerce.number().int().min(0).max(9999),
  scoreB: z.coerce.number().int().min(0).max(9999),
});

export const createPredictionSchema = z.object({
  matchId: z.string().min(1),
  predictedWinnerId: z.string().min(1),
});

export const createNotificationSchema = z.object({
  title: z.string().trim().min(1).max(140),
  body: z.string().trim().min(1).max(2000),
  tournamentId: z.string().optional(),
  expiresAt: z.coerce.date().optional().nullable(),
});
