"use client";

import { useState } from "react";
import useSWR from "swr";
import type { Tournament } from "@prisma/client";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import Link from "next/link";
import { ExternalLink } from "lucide-react";

const fetcher = (url: string) => fetch(url).then((r) => r.json());

type Participant = {
  id: string;
  displayName: string;
  status: string;
  seed: number | null;
};

type Match = {
  id: string;
  round: number;
  position: number;
  status: string;
  scoreA: number | null;
  scoreB: number | null;
  participantA: { id: string; displayName: string } | null;
  participantB: { id: string; displayName: string } | null;
};

const TABS = ["Overview", "Participants", "Matches", "Announcements"] as const;

export function ManageDashboard({ tournament }: { tournament: Tournament }) {
  const [tab, setTab] = useState<(typeof TABS)[number]>("Overview");
  const [banner, setBanner] = useState<{ type: "error" | "success"; message: string } | null>(null);

  const { data: participantsData, mutate: mutateParticipants } = useSWR<{ participants: Participant[] }>(
    `/api/tournaments/${tournament.id}/participants`,
    fetcher
  );
  const { data: matchesData, mutate: mutateMatches } = useSWR<{ matches: Match[] }>(
    `/api/tournaments/${tournament.id}/matches`,
    fetcher
  );

  const participants = participantsData?.participants ?? [];
  const matches = matchesData?.matches ?? [];
  const approved = participants.filter((p) => p.status === "APPROVED");
  const pending = participants.filter((p) => p.status === "PENDING");

  function flash(type: "error" | "success", message: string) {
    setBanner({ type, message });
    setTimeout(() => setBanner(null), 4000);
  }

  async function updateStatus(status: string) {
    const res = await fetch(`/api/tournaments/${tournament.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    const data = await res.json();
    if (!res.ok) return flash("error", data.error);
    flash("success", "Tournament status updated.");
    window.location.reload();
  }

  async function generateBracket() {
    const res = await fetch(`/api/tournaments/${tournament.id}/generate-bracket`, {
      method: "POST",
    });
    const data = await res.json();
    if (!res.ok) return flash("error", data.error);
    flash("success", "Bracket generated!");
    mutateMatches();
    window.location.reload();
  }

  async function approveParticipant(id: string, status: "APPROVED" | "REJECTED") {
    const res = await fetch(`/api/tournaments/${tournament.id}/participants/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (!res.ok) return flash("error", "Could not update participant");
    mutateParticipants();
  }

  async function removeParticipant(id: string) {
    const res = await fetch(`/api/tournaments/${tournament.id}/participants/${id}`, {
      method: "DELETE",
    });
    if (!res.ok) return flash("error", "Could not remove participant");
    mutateParticipants();
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="mb-1 flex items-center gap-2">
            <StatusBadge status={tournament.status} />
          </div>
          <h1 className="text-2xl font-bold">{tournament.name}</h1>
        </div>
        <Button variant="secondary" asChild>
          <Link href={`/tournaments/${tournament.slug}`}>
            <ExternalLink className="size-4" /> View public page
          </Link>
        </Button>
      </div>

      {banner && (
        <p
          className={`mb-4 rounded-md px-3 py-2 text-sm ${
            banner.type === "error" ? "bg-danger-soft text-danger" : "bg-success-soft text-success"
          }`}
        >
          {banner.message}
        </p>
      )}

      <div className="mb-6 flex gap-1 border-b border-border">
        {TABS.map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`border-b-2 px-4 py-2 text-sm font-medium ${
              tab === t ? "border-brand text-brand" : "border-transparent text-muted hover:text-foreground"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === "Overview" && (
        <Card>
          <CardHeader>
            <CardTitle>Tournament lifecycle</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            {tournament.status === "DRAFT" && (
              <Button onClick={() => updateStatus("REGISTRATION_OPEN")}>Open registration</Button>
            )}
            {tournament.status === "REGISTRATION_OPEN" && (
              <Button onClick={() => updateStatus("REGISTRATION_CLOSED")} variant="secondary">
                Close registration
              </Button>
            )}
            {(tournament.status === "REGISTRATION_CLOSED" || tournament.status === "DRAFT") && (
              <Button onClick={generateBracket} disabled={approved.length < 2}>
                Generate bracket ({approved.length} approved)
              </Button>
            )}
            {!["COMPLETED", "CANCELLED"].includes(tournament.status) && (
              <Button variant="destructive" onClick={() => updateStatus("CANCELLED")}>
                Cancel tournament
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      {tab === "Participants" && (
        <div className="flex flex-col gap-6">
          <AddParticipantForm tournamentId={tournament.id} onAdded={() => mutateParticipants()} onError={(m) => flash("error", m)} />

          {pending.length > 0 && (
            <div>
              <h3 className="mb-2 font-semibold">Pending approval ({pending.length})</h3>
              <div className="flex flex-col gap-2">
                {pending.map((p) => (
                  <div key={p.id} className="flex items-center justify-between rounded-lg border border-border bg-surface px-4 py-2">
                    <span>{p.displayName}</span>
                    <div className="flex gap-2">
                      <Button size="sm" onClick={() => approveParticipant(p.id, "APPROVED")}>
                        Approve
                      </Button>
                      <Button size="sm" variant="destructive" onClick={() => approveParticipant(p.id, "REJECTED")}>
                        Reject
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div>
            <h3 className="mb-2 font-semibold">Approved ({approved.length})</h3>
            <div className="flex flex-col gap-2">
              {approved.map((p) => (
                <div key={p.id} className="flex items-center justify-between rounded-lg border border-border bg-surface px-4 py-2">
                  <span>{p.seed ? `#${p.seed} ` : ""}{p.displayName}</span>
                  <Button size="sm" variant="ghost" onClick={() => removeParticipant(p.id)}>
                    Remove
                  </Button>
                </div>
              ))}
              {approved.length === 0 && <p className="text-sm text-muted">No approved participants yet.</p>}
            </div>
          </div>
        </div>
      )}

      {tab === "Matches" && (
        <div className="flex flex-col gap-3">
          {matches.length === 0 && <p className="text-muted">Generate the bracket to see matches here.</p>}
          {matches.map((m) => (
            <MatchRow key={m.id} match={m} onScored={() => { mutateMatches(); mutateParticipants(); }} onError={(msg) => flash("error", msg)} />
          ))}
        </div>
      )}

      {tab === "Announcements" && (
        <AnnouncementForm tournamentId={tournament.id} onSent={() => flash("success", "Announcement posted.")} onError={(m) => flash("error", m)} />
      )}
    </div>
  );
}

function AddParticipantForm({
  tournamentId,
  onAdded,
  onError,
}: {
  tournamentId: string;
  onAdded: () => void;
  onError: (m: string) => void;
}) {
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setLoading(true);
    const res = await fetch(`/api/tournaments/${tournamentId}/participants`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ displayName: name }),
    });
    setLoading(false);
    const data = await res.json();
    if (!res.ok) return onError(data.error);
    setName("");
    onAdded();
  }

  return (
    <form onSubmit={submit} className="flex gap-2">
      <Input
        placeholder="Add participant by name…"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <Button type="submit" disabled={loading}>
        Add
      </Button>
    </form>
  );
}

function MatchRow({
  match,
  onScored,
  onError,
}: {
  match: Match;
  onScored: () => void;
  onError: (m: string) => void;
}) {
  const [scoreA, setScoreA] = useState(match.scoreA ?? 0);
  const [scoreB, setScoreB] = useState(match.scoreB ?? 0);
  const [loading, setLoading] = useState(false);

  const ready = match.participantA && match.participantB;
  const locked = match.status === "COMPLETED" || match.status === "BYE";

  async function submit() {
    setLoading(true);
    const res = await fetch(`/api/matches/${match.id}/score`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ scoreA, scoreB }),
    });
    setLoading(false);
    const data = await res.json();
    if (!res.ok) return onError(data.error);
    onScored();
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface px-4 py-3">
      <div className="text-sm">
        <span className="mr-2 text-xs text-muted">R{match.round}</span>
        {match.participantA?.displayName ?? "TBD"} vs {match.participantB?.displayName ?? "TBD"}
      </div>
      {!ready ? (
        <StatusBadge status={match.status} />
      ) : locked ? (
        <span className="text-sm font-medium">
          {match.scoreA} – {match.scoreB}
        </span>
      ) : (
        <div className="flex items-center gap-2">
          <Input
            type="number"
            min={0}
            className="w-16"
            value={scoreA}
            onChange={(e) => setScoreA(Number(e.target.value))}
          />
          <span className="text-muted">–</span>
          <Input
            type="number"
            min={0}
            className="w-16"
            value={scoreB}
            onChange={(e) => setScoreB(Number(e.target.value))}
          />
          <Button size="sm" onClick={submit} disabled={loading}>
            Save
          </Button>
        </div>
      )}
    </div>
  );
}

function AnnouncementForm({
  tournamentId,
  onSent,
  onError,
}: {
  tournamentId: string;
  onSent: () => void;
  onError: (m: string) => void;
}) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const res = await fetch("/api/notifications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, body, tournamentId }),
    });
    setLoading(false);
    const data = await res.json();
    if (!res.ok) return onError(data.error);
    setTitle("");
    setBody("");
    onSent();
  }

  return (
    <form onSubmit={submit} className="flex max-w-lg flex-col gap-3">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="ann-title">Title</Label>
        <Input id="ann-title" value={title} onChange={(e) => setTitle(e.target.value)} required />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="ann-body">Message</Label>
        <Textarea id="ann-body" value={body} onChange={(e) => setBody(e.target.value)} required />
      </div>
      <Button type="submit" disabled={loading} className="self-start">
        Post announcement
      </Button>
    </form>
  );
}
