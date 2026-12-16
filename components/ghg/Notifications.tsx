"use client";

import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { Loaded, useResource } from "@/components/dashboard/resource";
import { Button } from "@/components/ui/form";
import { notificationApi, type NotificationRow } from "@/lib/ghg";
import { getToken } from "@/lib/session";
import { Card, PageTitle } from "./ui";

const ago = (iso: string) => {
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins} ${mins === 1 ? "minute" : "minutes"} ago`;
  const h = Math.round(mins / 60);
  if (h < 24) return `${h} ${h === 1 ? "hour" : "hours"} ago`;
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
};

/** Everything that happened that concerns you: reviews asked for, approvals, reminders. Opening one marks it read. */
export function Notifications() {
  const router = useRouter();
  const load = useCallback((t: string) => notificationApi.list(t), []);
  const [res, reload] = useResource(load);
  const [kept, setKept] = useState<{ items: NotificationRow[]; unread: number } | null>(null);
  const [busy, setBusy] = useState(false);
  if (res.kind === "ok" && kept !== res.data) setKept(res.data);
  const data = res.kind === "ok" ? res.data : kept;
  const changed = () => window.dispatchEvent(new Event("ghg-notifications-changed"));
  async function open(n: NotificationRow) {
    const token = getToken();
    if (token && !n.read) {
      await notificationApi.read(token, { ids: [n.id] }).catch(() => undefined);
      changed();
    }
    if (n.path) router.push(n.path);
    else reload();
  }
  async function readAll() {
    const token = getToken();
    if (!token || busy) return;
    setBusy(true);
    try {
      await notificationApi.read(token, { all: true });
      changed();
      reload();
    } finally {
      setBusy(false);
    }
  }
  const show = (d: { items: NotificationRow[]; unread: number }) => (
    <Card>
      {d.items.length === 0 ? (
        <p className="text-base text-gray-700">Nothing yet. When a review is asked for, a quarter is approved or a date is near, it appears here.</p>
      ) : (
        <>
          {d.unread > 0 && <div className="mb-4 max-w-52"><Button variant="secondary" loading={busy} loadingLabel="Saving" onClick={() => void readAll()}>Mark all as read</Button></div>}
          <ul className="divide-y divide-gray-200">
            {d.items.map((n) => (
              <li key={n.id}>
                <button type="button" onClick={() => void open(n)} className="flex min-h-11 w-full flex-col gap-1 py-3 text-left hover:bg-gray-50">
                  <span className={`break-words text-base text-gray-900 ${n.read ? "" : "font-semibold"}`}>{n.read ? "" : "New: "}{n.title}</span>
                  {n.body && <span className="break-words text-sm text-gray-700">{n.body}</span>}
                  <span className="text-sm text-gray-600">{n.company ? `${n.company}. ` : ""}{ago(n.created_at)}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  );
  return (
    <div>
      <PageTitle title="Notifications">The latest 50 things that concern you. They carry no figures. Open one to go to the right page.</PageTitle>
      {data && res.kind !== "error" ? show(data) : <Loaded resource={res} reload={reload}>{show}</Loaded>}
    </div>
  );
}
