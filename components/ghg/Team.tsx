"use client";

import { useCallback, useState, type FormEvent } from "react";
import { Loaded, useResource } from "@/components/dashboard/resource";
import { Alert, Button, SelectField, TextField } from "@/components/ui/form";
import { GHG_ROLE_LABELS, teamApi, type GhgRole } from "@/lib/ghg";
import { getToken } from "@/lib/session";
import { useGhg } from "./GhgContext";
import { Card } from "./ui";

const ROLES: GhgRole[] = ["data_entry", "reviewer", "approver", "read_only"];
const STATUS = { pending: "Waiting to be accepted", accepted: "Accepted", revoked: "Withdrawn", expired: "Expired" } as const;

/**
 * The person who set the company up invites their colleagues and gives each a role. The plan sets how many people there can be,
 * and a review needs three different people. The administrator can do the same for any company.
 */
export function TeamCard({ companyId }: { companyId: string }) {
  const { company, state } = useGhg();
  const isAdmin = state.kind === "ready" && state.access.isAdmin;
  const allowed = isAdmin || company?.is_owner === true;
  const load = useCallback((t: string) => (allowed ? teamApi.invitations(t, companyId) : Promise.resolve([])), [companyId, allowed]);
  const [res, reload] = useResource(load);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<GhgRole>("reviewer");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function run(key: string, fn: (t: string) => Promise<unknown>, done: string, after?: () => void) {
    const token = getToken();
    if (!token || busy) return;
    setBusy(key);
    setError("");
    setNotice("");
    try {
      await fn(token);
      setNotice(done);
      after?.();
      reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
    } finally {
      setBusy(null);
    }
  }

  if (!allowed) {
    return (
      <Card title="Add or remove people">
        <p className="text-base text-gray-700">The person who set this company up invites colleagues. Ask them, or the GHG administrator.</p>
      </Card>
    );
  }
  return (
    <Card title="Invite your colleagues" hint="They get an email with a link that works for 14 days and only for that address. A review needs three different people: one prepares, one reviews and one approves. The number of people depends on your plan.">
      {error && <div className="mb-4"><Alert>{error}</Alert></div>}
      {notice && <div className="mb-4"><Alert tone="success">{notice}</Alert></div>}
      <form
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          void run("invite", (t) => teamApi.invite(t, companyId, { email: email.trim(), role }), "Done. If they already have an account the role is active now, otherwise an invitation was sent.", () => setEmail(""));
        }}
        className="mb-6 grid max-w-3xl grid-cols-1 gap-4 sm:grid-cols-2"
        noValidate
      >
        <TextField label="Their email address" name="teamEmail" type="email" autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} />
        <SelectField label="Their role" name="teamRole" value={role} onChange={(e) => setRole(e.target.value as GhgRole)}>
          {ROLES.map((r) => <option key={r} value={r}>{GHG_ROLE_LABELS[r]}</option>)}
        </SelectField>
        <div className="sm:col-span-2 max-w-48"><Button type="submit" variant="ghg" loading={busy === "invite"} loadingLabel="Sending" disabled={!email.trim()}>Send invitation</Button></div>
      </form>
      <Loaded resource={res} reload={reload} empty={(d) => (d.length === 0 ? "No invitations yet." : null)}>
        {(rows) => (
          <ul className="divide-y divide-gray-200">
            {rows.map((i) => (
              <li key={i.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                <p className="min-w-0 break-words text-base text-gray-900">{i.email}, {GHG_ROLE_LABELS[i.role]}. <span className="text-gray-700">{STATUS[i.status]}</span></p>
                {i.status === "pending" && (
                  <span className="flex gap-4">
                    <button type="button" disabled={busy !== null} onClick={() => void run(`r-${i.id}`, (t) => teamApi.resend(t, i.id), "A new link was sent.")} className="min-h-11 text-sm underline underline-offset-2">Send again</button>
                    <button type="button" disabled={busy !== null} onClick={() => void run(`w-${i.id}`, (t) => teamApi.revoke(t, i.id), "Invitation withdrawn.")} className="min-h-11 text-sm underline underline-offset-2">Withdraw</button>
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </Loaded>
    </Card>
  );
}
