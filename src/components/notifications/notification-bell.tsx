"use client";

import useSWR from "swr";
import { useState } from "react";
import { Bell } from "lucide-react";
import { formatDateTime } from "@/lib/utils";

type Notification = {
  id: string;
  title: string;
  body: string;
  type: string;
  readAt: string | null;
  createdAt: string;
};

const fetcher = (url: string) => fetch(url).then((r) => r.json());

/**
 * Polls for notifications every 15s — matches the original architecture's
 * "clients poll server for synchronized information" model (BLUEPRINT.md §6).
 */
export function NotificationBell() {
  const { data, mutate } = useSWR<{ notifications: Notification[] }>(
    "/api/notifications",
    fetcher,
    { refreshInterval: 15000 }
  );
  const [open, setOpen] = useState(false);

  const notifications = data?.notifications ?? [];
  const unread = notifications.filter((n) => !n.readAt).length;

  async function markRead(id: string) {
    await fetch(`/api/notifications/${id}/read`, { method: "POST" });
    mutate();
  }

  return (
    <div className="relative">
      <button
        className="relative rounded-full p-2 hover:bg-brand-soft"
        onClick={() => setOpen((o) => !o)}
        aria-label="Notifications"
      >
        <Bell className="size-5" />
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex size-4 items-center justify-center rounded-full bg-danger text-[10px] text-white">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 mt-2 w-80 rounded-xl border border-border bg-surface shadow-lg">
          <div className="border-b border-border px-4 py-3 text-sm font-semibold">
            Notifications
          </div>
          <div className="max-h-96 overflow-y-auto">
            {notifications.length === 0 ? (
              <p className="p-4 text-sm text-muted">You&apos;re all caught up.</p>
            ) : (
              notifications.map((n) => (
                <button
                  key={n.id}
                  onClick={() => markRead(n.id)}
                  className={`block w-full border-b border-border px-4 py-3 text-left text-sm hover:bg-brand-soft ${
                    n.readAt ? "opacity-60" : ""
                  }`}
                >
                  <p className="font-medium">{n.title}</p>
                  <p className="text-muted">{n.body}</p>
                  <p className="mt-1 text-xs text-muted">{formatDateTime(n.createdAt)}</p>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
