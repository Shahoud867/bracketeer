"use client";

import useSWR from "swr";
import { Users, ListChecks } from "lucide-react";

const fetcher = (url: string) => fetch(url).then((r) => r.json());

type Stats = {
  participantCount: number;
  totalMatches: number;
  completedMatches: number;
  progressPercent: number;
};

/** Polls tournament-wide stats every 10s — module 2.6.2 in the original spec. */
export function StatsBar({ tournamentId }: { tournamentId: string }) {
  const { data } = useSWR<{ stats: Stats }>(`/api/tournaments/${tournamentId}/stats`, fetcher, {
    refreshInterval: 10000,
  });
  const stats = data?.stats;

  return (
    <div className="rounded-xl border border-border bg-surface p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="flex items-center gap-1.5 text-muted">
          <Users className="size-4" /> {stats?.participantCount ?? "—"} participants
        </span>
        <span className="flex items-center gap-1.5 text-muted">
          <ListChecks className="size-4" />
          {stats ? `${stats.completedMatches}/${stats.totalMatches} matches played` : "—"}
        </span>
        <span className="font-medium">{stats?.progressPercent ?? 0}% complete</span>
      </div>
      <div className="h-2.5 w-full overflow-hidden rounded-full bg-border">
        <div
          className="h-full rounded-full bg-brand transition-all duration-500"
          style={{ width: `${stats?.progressPercent ?? 0}%` }}
        />
      </div>
    </div>
  );
}
