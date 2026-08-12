"use client";

import useSWR from "swr";
import { useSession } from "next-auth/react";
import { useState } from "react";
import { StatusBadge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { Trophy } from "lucide-react";

const fetcher = (url: string) => fetch(url).then((r) => r.json());

type MatchParticipant = { id: string; displayName: string; seed: number | null } | null;
type Match = {
  id: string;
  round: number;
  position: number;
  status: string;
  scoreA: number | null;
  scoreB: number | null;
  participantA: MatchParticipant;
  participantB: MatchParticipant;
  winner: { id: string; displayName: string } | null;
};

function roundLabel(round: number, totalRounds: number) {
  const fromEnd = totalRounds - round;
  if (fromEnd === 0) return "Final";
  if (fromEnd === 1) return "Semifinal";
  if (fromEnd === 2) return "Quarterfinal";
  return `Round ${round}`;
}

function MatchSide({
  p,
  score,
  isWinner,
  isDone,
}: {
  p: MatchParticipant;
  score: number | null;
  isWinner: boolean;
  isDone: boolean;
}) {
  return (
    <div
      className={cn(
        "flex items-center justify-between rounded-md px-2.5 py-1.5 text-sm",
        isWinner && isDone ? "bg-brand-soft font-semibold text-brand" : "text-foreground"
      )}
    >
      <span className="flex items-center gap-1.5 truncate">
        {p?.seed && <span className="text-xs text-muted">#{p.seed}</span>}
        {p?.displayName ?? <span className="text-muted">TBD</span>}
      </span>
      {score !== null && <span>{score}</span>}
    </div>
  );
}

function MatchCard({
  match,
  canPredict,
  onPredict,
  myPrediction,
}: {
  match: Match;
  canPredict: boolean;
  onPredict: (matchId: string, winnerId: string) => void;
  myPrediction?: string;
}) {
  const isDone = match.status === "COMPLETED" || match.status === "BYE";

  return (
    <div className="w-64 rounded-lg border border-border bg-surface shadow-sm">
      <div className="flex items-center justify-between border-b border-border px-2.5 py-1.5">
        <StatusBadge status={match.status} />
      </div>
      <MatchSide
        p={match.participantA}
        score={match.scoreA}
        isWinner={match.winner?.id === match.participantA?.id}
        isDone={isDone}
      />
      <div className="border-t border-border" />
      <MatchSide
        p={match.participantB}
        score={match.scoreB}
        isWinner={match.winner?.id === match.participantB?.id}
        isDone={isDone}
      />

      {canPredict && match.status === "SCHEDULED" && match.participantA && match.participantB && (
        <div className="flex gap-1 border-t border-border p-2">
          {myPrediction ? (
            <p className="w-full text-center text-xs text-muted">
              You predicted{" "}
              <span className="font-medium text-brand">
                {myPrediction === match.participantA.id
                  ? match.participantA.displayName
                  : match.participantB.displayName}
              </span>
            </p>
          ) : (
            <>
              <button
                onClick={() => onPredict(match.id, match.participantA!.id)}
                className="flex-1 rounded-md border border-border py-1 text-xs hover:bg-brand-soft"
              >
                Pick A
              </button>
              <button
                onClick={() => onPredict(match.id, match.participantB!.id)}
                className="flex-1 rounded-md border border-border py-1 text-xs hover:bg-brand-soft"
              >
                Pick B
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

export function BracketView({ tournamentId, champion }: { tournamentId: string; champion?: string | null }) {
  const { data: session } = useSession();
  const { data, mutate } = useSWR<{ matches: Match[] }>(
    `/api/tournaments/${tournamentId}/matches`,
    fetcher,
    { refreshInterval: 10000 }
  );
  const { data: predictionsData, mutate: mutatePredictions } = useSWR<{
    predictions: { matchId: string; predictedWinnerId: string }[];
  }>(session ? `/api/predictions?tournamentId=${tournamentId}` : null, fetcher);

  const [error, setError] = useState<string | null>(null);

  const matches = data?.matches ?? [];
  if (matches.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-border py-16 text-center text-muted">
        The bracket hasn&apos;t been generated yet.
      </div>
    );
  }

  const totalRounds = Math.max(...matches.map((m) => m.round));
  const rounds = Array.from({ length: totalRounds }, (_, i) => i + 1).map((round) => ({
    round,
    matches: matches.filter((m) => m.round === round).sort((a, b) => a.position - b.position),
  }));

  const predictionsByMatch = new Map(
    (predictionsData?.predictions ?? []).map((p) => [p.matchId, p.predictedWinnerId])
  );

  async function handlePredict(matchId: string, winnerId: string) {
    setError(null);
    const res = await fetch("/api/predictions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ matchId, predictedWinnerId: winnerId }),
    });
    if (!res.ok) {
      const data = await res.json();
      setError(data.error ?? "Could not save prediction");
      return;
    }
    mutatePredictions();
    mutate();
  }

  return (
    <div>
      {champion && (
        <div className="mb-6 flex items-center gap-3 rounded-xl border border-brand/30 bg-brand-soft px-5 py-4">
          <Trophy className="size-6 text-brand" />
          <p className="font-semibold text-brand">Champion: {champion}</p>
        </div>
      )}
      {error && (
        <p role="alert" className="mb-4 rounded-md bg-danger-soft px-3 py-2 text-sm text-danger">
          {error}
        </p>
      )}
      <div className="flex gap-8 overflow-x-auto pb-4">
        {rounds.map(({ round, matches }) => (
          <div key={round} className="flex flex-col justify-around gap-6">
            <p className="text-center text-xs font-semibold uppercase tracking-wide text-muted">
              {roundLabel(round, totalRounds)}
            </p>
            <div className="flex flex-col justify-around gap-6" style={{ minHeight: "100%" }}>
              {matches.map((m) => (
                <MatchCard
                  key={m.id}
                  match={m}
                  canPredict={!!session}
                  onPredict={handlePredict}
                  myPrediction={predictionsByMatch.get(m.id)}
                />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
