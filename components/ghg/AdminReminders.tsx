"use client";

import { useCallback, useState } from "react";
import { Loaded, useResource } from "@/components/dashboard/resource";
import { Alert, Button, TextField } from "@/components/ui/form";
import { reminderApi, type ReminderPreview } from "@/lib/ghg";
import { getToken } from "@/lib/session";
import { useGhg } from "./GhgContext";
import { Card, PageTitle } from "./ui";

const RESULT: Record<ReminderPreview["companies"][number]["result"], string> = {
  will_remind: "Will be reminded",
  already_sent: "Already reminded for this day",
  already_approved: "Quarter already approved",
  not_verified: "Company not verified yet",
  nobody: "Nobody with a role to send to",
  opted_out: "Company has switched reminders off",
};
const longDate = (ymd: string) => new Date(`${ymd}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

/** Reminders before the submission date: when they go, who gets them, and what has been sent. */
export function AdminReminders() {
  const { state } = useGhg();
  if (state.kind !== "ready") return null;
  if (!state.access.isAdmin) {
    return (
      <section className="max-w-xl space-y-3">
        <h1 className="text-2xl font-semibold tracking-tight text-gray-900">This part is for the administrator</h1>
        <p className="text-base text-gray-700">Only the GHG administrator can set reminders.</p>
      </section>
    );
  }
  return <Inner />;
}

function Inner() {
  const load = useCallback((t: string) => reminderApi.preview(t), []);
  const [res, reload] = useResource(load);
  const [kept, setKept] = useState<ReminderPreview | null>(null);
  if (res.kind === "ok" && kept !== res.data) setKept(res.data);
  const data = res.kind === "ok" ? res.data : kept;
  const show = (d: ReminderPreview) => <Body d={d} reload={reload} />;
  return (
    <div>
      <PageTitle eyebrow="Administration" title="Deadline reminders">
        Before the submission date, the people who prepare, review and approve at each company get a short email if the quarter is not approved yet. Each reminder goes once. The email says a date is near and links to the filing page. It carries no figures.
      </PageTitle>
      {data && res.kind !== "error" ? show(data) : <Loaded resource={res} reload={reload}>{show}</Loaded>}
    </div>
  );
}

function Body({ d, reload }: { d: ReminderPreview; reload: () => void }) {
  const [enabled, setEnabled] = useState(d.settings.enabled);
  const [days, setDays] = useState(d.settings.daysBefore.join(", "));
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  async function act(key: string, fn: (t: string) => Promise<string>) {
    const token = getToken();
    if (!token || busy) return;
    setBusy(key);
    setError("");
    setDone("");
    try {
      setDone(await fn(token));
      reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
    } finally {
      setBusy("");
    }
  }
  const p = d.plan;
  const will = d.companies.filter((c) => c.result === "will_remind").length;
  const shown = d.companies.filter((c) => c.result !== "not_verified" && c.result !== "nobody");
  return (
    <>
      {error && <div className="mb-4"><Alert>{error}</Alert></div>}
      {done && <div className="mb-4"><Alert tone="success">{done}</Alert></div>}
      <Card title="Where things stand">
        {p.deadline ? (
          <div className="space-y-1 text-base text-gray-900">
            <p>The submission date is <strong>{longDate(p.deadline)}</strong>{p.daysLeft !== null && p.daysLeft >= 0 ? `, ${p.daysLeft === 0 ? "today" : `in ${p.daysLeft} ${p.daysLeft === 1 ? "day" : "days"}`}` : ""}.</p>
            {p.year && <p>It counts as the date for <strong>Q{p.quarter} {p.year}</strong>, the latest quarter that had ended before it.</p>}
            <p className="text-gray-700">{p.reason ?? (p.offset !== null ? `The ${p.offset}-day reminder is due now. ${will} ${will === 1 ? "company is" : "companies are"} waiting for it.` : "")}</p>
          </div>
        ) : (
          <p className="text-base text-gray-900">No submission date is set. Set it on the Overview page, after confirming it with NUPRC. Until then no reminder is sent.</p>
        )}
      </Card>
      <Card title="When reminders go">
        <div className="max-w-xl space-y-4">
          <label className="flex min-h-11 cursor-pointer items-center gap-3 text-base text-gray-900">
            <input type="checkbox" className="size-5" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
            Send reminders
          </label>
          <TextField label="Days before the date" name="reminderDays" inputMode="numeric" value={days} onChange={(e) => setDays(e.target.value)} hint="Separate with commas, for example 14, 7, 1. Up to six. A reminder goes once for each day." />
          <div className="max-w-48"><Button variant="ghg" loading={busy === "save"} loadingLabel="Saving" onClick={() => void act("save", async (t) => { await reminderApi.save(t, { enabled, daysBefore: days }); return "Saved."; })}>Save</Button></div>
        </div>
      </Card>
      {d.companies.length > 0 && (
        <Card title="Companies for the reminder that is due" hint="Only verified companies whose quarter is not approved get one.">
          <ul className="divide-y divide-gray-200">
            {shown.slice(0, 50).map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2 first:pt-0 last:pb-0">
                <span className="min-w-0 break-words text-base text-gray-900">{c.name}</span>
                <span className="text-sm text-gray-700">{RESULT[c.result]}</span>
              </li>
            ))}
          </ul>
          {shown.length > 50 && <p className="mt-3 text-sm text-gray-700">And {shown.length - 50} more. Only the first 50 are listed.</p>}
          {will > 0 && (
            <div className="mt-4 max-w-72">
              <Button variant="secondary" loading={busy === "run"} loadingLabel="Sending" onClick={() => void act("run", async (t) => { const r = await reminderApi.run(t); return `${r.sent} ${r.sent === 1 ? "email" : "emails"} queued for ${r.companies} ${r.companies === 1 ? "company" : "companies"}.`; })}>Send the due reminder now</Button>
              <p className="mt-2 text-sm text-gray-700">This is also done automatically once an hour, so you only need it to send early.</p>
            </div>
          )}
        </Card>
      )}
      <Card title="Sent so far">
        {d.log.length === 0 ? <p className="text-base text-gray-700">Nothing yet.</p> : (
          <ul className="divide-y divide-gray-200">
            {d.log.map((l, i) => (
              <li key={i} className="py-2 first:pt-0 last:pb-0 text-base text-gray-900">
                {l.company}: {l.sent ? `${l.days_before}-day reminder to ${l.recipients} ${l.recipients === 1 ? "person" : "people"}` : l.recipients === 0 && l.days_before ? `${l.days_before}-day reminder not sent (covered by a later one, or nobody to send to)` : "not sent"} for Q{l.quarter} {l.year}, date {longDate(l.deadline.slice(0, 10))}.
                <span className="text-sm text-gray-700"> Recorded {new Date(l.created_at).toLocaleDateString("en-GB")}.</span>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-sm text-gray-700">Emails are written to the email log and sent when the mail server is set up. If mail is not set up they show as skipped there.</p>
      </Card>
    </>
  );
}
