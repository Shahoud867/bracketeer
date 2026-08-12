"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

export function RegisterButton({
  tournamentId,
  status,
  isAuthenticated,
  alreadyRegistered,
  full,
}: {
  tournamentId: string;
  status: string;
  isAuthenticated: boolean;
  alreadyRegistered: boolean;
  full: boolean;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(alreadyRegistered);

  if (!isAuthenticated) {
    return (
      <Button onClick={() => router.push(`/login?callbackUrl=/tournaments`)} variant="secondary">
        Sign in to register
      </Button>
    );
  }

  if (done) {
    return (
      <Button variant="secondary" disabled>
        You&apos;re registered
      </Button>
    );
  }

  if (status !== "REGISTRATION_OPEN") {
    return (
      <Button variant="secondary" disabled>
        Registration closed
      </Button>
    );
  }

  if (full) {
    return (
      <Button variant="secondary" disabled>
        Tournament full
      </Button>
    );
  }

  async function register() {
    setLoading(true);
    setError(null);
    const res = await fetch(`/api/tournaments/${tournamentId}/participants`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    setLoading(false);
    if (!res.ok) {
      const data = await res.json();
      setError(data.error ?? "Could not register");
      return;
    }
    setDone(true);
    router.refresh();
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <Button onClick={register} disabled={loading}>
        {loading ? "Registering…" : "Register"}
      </Button>
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}
