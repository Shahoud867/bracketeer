"use client";

import useSWR from "swr";

const fetcher = (url: string) => fetch(url).then((r) => r.json());

type Row = {
  participantId: string;
  displayName: string;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  points: number;
  scoreFor: number;
  scoreAgainst: number;
};

export function StandingsTable({ tournamentId }: { tournamentId: string }) {
  const { data } = useSWR<{ standings: Row[] }>(
    `/api/tournaments/${tournamentId}/standings`,
    fetcher,
    { refreshInterval: 10000 }
  );
  const standings = data?.standings ?? [];

  if (standings.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-border py-16 text-center text-muted">
        Standings will appear once the schedule is generated.
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-border">
      <table className="w-full text-left text-sm">
        <thead className="bg-brand-soft text-xs uppercase tracking-wide text-muted">
          <tr>
            <th className="px-4 py-3">#</th>
            <th className="px-4 py-3">Participant</th>
            <th className="px-4 py-3 text-center">P</th>
            <th className="px-4 py-3 text-center">W</th>
            <th className="px-4 py-3 text-center">D</th>
            <th className="px-4 py-3 text-center">L</th>
            <th className="px-4 py-3 text-center">+/-</th>
            <th className="px-4 py-3 text-center font-semibold">Pts</th>
          </tr>
        </thead>
        <tbody>
          {standings.map((row, i) => (
            <tr key={row.participantId} className="border-t border-border">
              <td className="px-4 py-3 text-muted">{i + 1}</td>
              <td className="px-4 py-3 font-medium">{row.displayName}</td>
              <td className="px-4 py-3 text-center">{row.played}</td>
              <td className="px-4 py-3 text-center">{row.wins}</td>
              <td className="px-4 py-3 text-center">{row.draws}</td>
              <td className="px-4 py-3 text-center">{row.losses}</td>
              <td className="px-4 py-3 text-center">{row.scoreFor - row.scoreAgainst}</td>
              <td className="px-4 py-3 text-center font-semibold text-brand">{row.points}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
