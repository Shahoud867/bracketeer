import { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: "PARTICIPANT" | "ORGANIZER" | "ADMIN";
    } & DefaultSession["user"];
  }

  interface User {
    role?: "PARTICIPANT" | "ORGANIZER" | "ADMIN";
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id: string;
    role: "PARTICIPANT" | "ORGANIZER" | "ADMIN";
  }
}
