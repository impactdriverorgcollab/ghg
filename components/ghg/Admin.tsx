"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useState, type FormEvent, type ReactNode } from "react";
import { Loaded, useResource } from "@/components/dashboard/resource";
import { Alert, Button, SelectField, TextAreaField, TextField } from "@/components/ui/form";
import { adminApi, controlApi, ghg, GHG_ROLE_LABELS, PLAN_LABELS, setupApi, STATUS_LABELS, type AdminCompany, type GhgRole, type GhgSettings, type PlanKey, type RuleMode, type RuleRow } from "@/lib/ghg";
import { getToken } from "@/lib/session";
import { useGhg } from "./GhgContext";
import { actionLabel, detailText } from "./labels";
import { AccessRequestsCard } from "./SignUp";
import { Card, PageTitle, Section, Tile } from "./ui";

/** The GHG administrator's end. Everyone else is told it is not for them, and the server refuses them as well. */
function AdminOnly({ children }: { children: ReactNode }) {
  const { state } = useGhg();
  if (state.kind !== "ready") return null;
  if (!state.access.isAdmin) {
    return (
      <section className="max-w-xl space-y-3">
        <h1 className="text-2xl font-semibold tracking-tight text-gray-900">This part is for the administrator</h1>
        <p className="text-base text-gray-700">Only the GHG administrator can see operators, invitations and the email log.</p>
      </section>
    );
  }
  return <>{children}</>;
}

const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "Never");
const days = (iso: string) => Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 86400000));

function useAct() {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const run = async (key: string, fn: (t: string) => Promise<unknown>, done: string, after?: () => void) => {
    const token = getToken();
    if (!token || busy) return;
    setBusy(key);
    setError("");
    setNotice("");
    try {
      await fn(token);
      setNotice(done);
      after?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
    } finally {
      setBusy(null);
    }
  };
  return { busy, error, notice, run };
}

const Messages = ({ error, notice }: { error: string; notice: string }) => (
  <>
    {error && <div className="mb-4"><Alert>{error}</Alert></div>}
    {notice && <div className="mb-4"><Alert tone="success">{notice}</Alert></div>}
  </>
);

// ---------------------------------------------------------------------------------------------- overview

export function AdminOverview() {
  return (
    <AdminOnly>
      <OverviewInner />
    </AdminOnly>
  );
}

function OverviewInner() {
  const load = useCallback((t: string) => adminApi.overview(t), []);
  const [res, reload] = useResource(load);
  return (
    <div>
      <PageTitle eyebrow="Administrator area" title="Administration">How the product is set up, who is using it, and what is waiting on someone.</PageTitle>
      <Loaded resource={res} reload={reload}>
        {(d) => (
          <div className="space-y-10">
            <Section title="How to bring a new operator on" id="start-h">
              <ol className="space-y-3 rounded-lg bg-white p-5 text-base text-gray-900 sm:p-6">
                <li><span className="font-semibold">1. Add the operator.</span> Open <Link href="/ghg/admin/operators" className="font-semibold underline underline-offset-2">Operators</Link>, type the company name and short code. You can invite its first person in the same step.</li>
                <li><span className="font-semibold">2. Invite its people.</span> Open <Link href="/ghg/admin/people" className="font-semibold underline underline-offset-2">Access and invitations</Link>, enter each email address, choose the role and the operator, and press Send invitation. They get an email.</li>
                <li><span className="font-semibold">3. They accept.</span> The person opens the link in the email, creates a password if they do not have an account, and accepts. You can watch the status on the same page, and send the invitation again or withdraw it.</li>
                <li><span className="font-semibold">4. They get on with the work.</span> A data entry person sets up facilities and enters figures. A reviewer and an approver, who must be different people, sign each quarter off.</li>
              </ol>
            </Section>

            <Section title="At a glance" id="glance-h">
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                <Tile label="Operators" value={d.counts.companies} />
                <Tile label="People with access" value={d.counts.people} />
                <Tile label="Open invitations" value={d.counts.open_invitations} />
                <Tile label="Emails needing attention" value={d.counts.failed_emails + d.counts.skipped_emails} />
              </div>
            </Section>

            <Section title="Waiting on someone" id="waiting-h">
              {d.waiting.length === 0 ? (
                <p className="rounded-lg bg-white p-5 text-base text-gray-700">No quarter is waiting for a review or an approval.</p>
              ) : (
                <ul className="divide-y divide-gray-200 overflow-hidden rounded-lg bg-white">
                  {d.waiting.map((w) => (
                    <li key={w.id} className="grid grid-cols-1 gap-x-4 gap-y-1 px-5 py-4 sm:grid-cols-3">
                      <span className="text-base font-semibold text-gray-900">{w.company}</span>
                      <span className="text-base text-gray-700">Q{w.quarter} {w.year}: {STATUS_LABELS[w.status]}</span>
                      <span className="text-base text-gray-700 sm:text-right">{days(w.since) === 0 ? "Today" : `${days(w.since)} ${days(w.since) === 1 ? "day" : "days"} ago`}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Section>

            <Section title="Rules NUPRC has not fixed" id="rules-h">
              <SettingsCard />
            </Section>

            <Section title="How strict each check is" id="modes-h">
              <RulesCard />
            </Section>

            <Section title="Upstream operators list" id="directory-h">
              <DirectoryCard />
            </Section>

            <Section title="How this product is set up" id="setup-h">
              <ul className="divide-y divide-gray-200 overflow-hidden rounded-lg bg-white">
                <Setup ok={d.system.emailConfigured} title="Email" good="Emails are sent to people when something needs them." bad="No mail server is set up. Invitations and notifications are recorded in the email log but not sent." />
                <Setup ok={d.system.virusScannerConfigured} title="Virus scanning" good="Uploaded files are checked by the virus scanner." bad="No virus scanner is set up. In production, evidence files cannot be accepted until one is." />
                <Setup ok={d.system.templateFilePresent} title="NUPRC Excel file" good="The NUPRC Excel file is in place for downloads." bad="The NUPRC Excel file is missing, so Excel downloads will fail." />
                <Setup ok={!!d.system.registryVersion} title="Template version" good={`Using the NUPRC template version ${d.system.registryVersion}.`} bad="The template has not been loaded." />
                <Setup ok={d.system.bootstrapAdminsConfigured} title="First administrator" good="The first administrator can be created from the setting." bad="No first-administrator address is set. That is fine once an administrator exists." neutral />
              </ul>
            </Section>
          </div>
        )}
      </Loaded>
    </div>
  );
}

function Setup({ ok, title, good, bad, neutral }: { ok: boolean; title: string; good: string; bad: string; neutral?: boolean }) {
  return (
    <li className="grid grid-cols-1 items-center gap-x-4 gap-y-1 px-5 py-4 sm:grid-cols-4">
      <span className="text-base font-semibold text-gray-900">{title}</span>
      <span className={`w-fit rounded-full px-3 py-1 text-sm font-semibold ${ok ? "bg-ghg-50 text-ghg-800" : neutral ? "bg-gray-100 text-gray-900" : "bg-amber-50 text-amber-900"}`}>{ok ? "Ready" : neutral ? "Not set" : "Needs setting up"}</span>
      <span className="text-base text-gray-700 sm:col-span-2">{ok ? good : bad}</span>
    </li>
  );
}

function SettingsCard() {
  const load = useCallback((t: string) => adminApi.settings(t), []);
  const [res, reload] = useResource(load);
  return (
    <Loaded resource={res} reload={reload}>
      {(d) => <SettingsForm initial={d} />}
    </Loaded>
  );
}

function SettingsForm({ initial }: { initial: GhgSettings }) {
  const [pct, setPct] = useState(initial.consistencyThresholdPct === null ? "" : String(initial.consistencyThresholdPct));
  const [policy, setPolicy] = useState(initial.evidencePolicy);
  const [nextDate, setNextDate] = useState(initial.nextSubmissionDate ?? "");
  const [price, setPrice] = useState(initial.defaultPricePerAsset === null ? "" : String(initial.defaultPricePerAsset));
  const [currency, setCurrency] = useState<string>(initial.priceCurrency);
  const { busy, error, notice, run } = useAct();
  function save(e: FormEvent) {
    e.preventDefault();
    void run("settings", (t) => adminApi.saveSettings(t, { consistencyThresholdPct: pct, evidencePolicy: policy, nextSubmissionDate: nextDate, defaultPricePerAsset: price, priceCurrency: currency }), "Saved. Quarters are checked against these from now on.");
  }
  return (
    <form onSubmit={save} className="space-y-4 rounded-lg bg-white p-5 sm:p-6" noValidate>
      <p className="text-base text-gray-700">NUPRC has not said what size of month-to-month change is unusual, or how strictly every figure must be backed by a file. You decide here, and it applies to every operator. Each change is recorded in the audit trail.</p>
      <Messages error={error} notice={notice} />
      <div className="grid max-w-2xl grid-cols-1 gap-4 sm:grid-cols-2">
        <TextField label="Flag a facility whose monthly total moves by more than (%)" name="threshold" optional inputMode="decimal" hint="Leave empty and the check is not run." value={pct} onChange={(e) => setPct(e.target.value)} />
        <SelectField label="A monthly figure with no evidence file" name="evidencePolicy" value={policy} onChange={(e) => setPolicy(e.target.value as GhgSettings["evidencePolicy"])}>
          <option value="off">Is not checked</option>
          <option value="warn">Gets a warning</option>
          <option value="block">Stops approval (an approver can waive with a reason)</option>
        </SelectField>
        <TextField label="Default price per asset, per year" name="defaultPrice" optional inputMode="decimal" hint="The starting price when you subscribe a company. You can change it for each company." value={price} onChange={(e) => setPrice(e.target.value)} />
        <SelectField label="Price currency" name="priceCurrency" value={currency} onChange={(e) => setCurrency(e.target.value)}>
          <option value="USD">US dollars</option>
          <option value="NGN">Naira</option>
        </SelectField>
        <TextField label="Date of the next quarterly submission" name="nextSubmission" type="date" optional hint="Confirm the date with NUPRC first. Leave empty and the dashboard says it is not set." value={nextDate} onChange={(e) => setNextDate(e.target.value)} />
      </div>
      <div className="max-w-48"><Button type="submit" variant="ghg" loading={busy === "settings"} loadingLabel="Saving">Save rules</Button></div>
    </form>
  );
}

// ---------------------------------------------------------------------------------------------- operators

export function AdminOperators() {
  return (
    <AdminOnly>
      <OperatorsInner />
    </AdminOnly>
  );
}

function OperatorsInner() {
  const { reload: reloadAccess } = useGhg();
  const load = useCallback((t: string) => adminApi.companies(t), []);
  const [res, reload] = useResource(load);
  const loadSettings = useCallback((t: string) => adminApi.settings(t), []);
  const [settingsRes] = useResource(loadSettings);
  const defaults = settingsRes.kind === "ok" ? { price: settingsRes.data.defaultPricePerAsset, currency: settingsRes.data.priceCurrency } : { price: null, currency: "USD" as const };
  const [name, setName] = useState("");
  const [abbr, setAbbr] = useState("");
  const [firstEmail, setFirstEmail] = useState("");
  const [firstRole, setFirstRole] = useState<GhgRole>("approver");
  const { busy, error, notice, run } = useAct();

  function add(e: FormEvent) {
    e.preventDefault();
    const invited = firstEmail.trim();
    void run(
      "add",
      async (t) => {
        const c = await ghg.addCompany(t, { name: name.trim(), abbreviation: abbr.trim() });
        if (invited) await adminApi.invite(t, { email: invited, role: firstRole, companyId: c.id });
      },
      invited ? `${name.trim()} is added and ${invited} has been invited as ${GHG_ROLE_LABELS[firstRole].toLowerCase()}. Invite the rest of its people from Access and invitations.` : `${name.trim()} is added. Now invite its people: use Invite someone in the list below.`,
      () => {
      setName("");
      setAbbr("");
      setFirstEmail("");
      reload();
      reloadAccess();
    });
  }

  return (
    <div>
      <PageTitle eyebrow="Administrator area" title="Operators">Each operator company keeps its facilities and figures apart from the others. Add the company first, then invite its people.</PageTitle>
      <Messages error={error} notice={notice} />
      <Card title="Add an operator">
        <form onSubmit={add} className="grid max-w-2xl grid-cols-1 gap-4 sm:grid-cols-3" noValidate>
          <div className="sm:col-span-2"><TextField label="Company name" name="opName" value={name} onChange={(e) => setName(e.target.value)} /></div>
          <TextField label="Short code" name="opAbbr" hint="As NUPRC's Excel asks for it." value={abbr} onChange={(e) => setAbbr(e.target.value)} />
          <div className="sm:col-span-3 mt-2 rounded-lg bg-canvas p-4">
            <p className="mb-3 text-base font-semibold text-gray-900">Invite the first person (optional)</p>
            <p className="mb-3 text-sm text-gray-700">They get an email with a link to set up their access. You can invite more people later.</p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <TextField label="Their email address" name="firstEmail" type="email" autoComplete="off" optional value={firstEmail} onChange={(e) => setFirstEmail(e.target.value)} />
              <SelectField label="Their role" name="firstRole" value={firstRole} onChange={(e) => setFirstRole(e.target.value as GhgRole)}>
                {(["approver", "reviewer", "data_entry", "read_only"] as GhgRole[]).map((r) => <option key={r} value={r}>{GHG_ROLE_LABELS[r]}</option>)}
              </SelectField>
            </div>
          </div>
          <div className="sm:col-span-3 max-w-56"><Button type="submit" variant="ghg" loading={busy === "add"} loadingLabel="Saving" disabled={!name.trim() || !abbr.trim()}>{firstEmail.trim() ? "Add operator and invite" : "Add operator"}</Button></div>
        </form>
      </Card>
      <Loaded resource={res} reload={reload} empty={(d) => (d.length === 0 ? "No operator has been added yet." : null)}>
        {(rows) => (
          <div className="overflow-x-auto rounded-lg bg-white">
            <table className="w-full min-w-3xl text-left text-base">
              <caption className="sr-only">Operators</caption>
              <thead>
                <tr className="border-b border-gray-200 text-sm text-gray-700">
                  <th scope="col" className="px-5 py-3 font-normal">Operator</th>
                  <th scope="col" className="px-5 py-3 font-normal">Plan</th>
                  <th scope="col" className="px-5 py-3 text-right font-normal">Facilities</th>
                  <th scope="col" className="px-5 py-3 text-right font-normal">People</th>
                  <th scope="col" className="px-5 py-3 text-right font-normal">Waiting</th>
                  <th scope="col" className="px-5 py-3 font-normal">Last activity</th>
                  <th scope="col" className="px-5 py-3 font-normal"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {rows.map((c) => (
                  <tr key={c.id}>
                    <td className="px-5 py-3 text-gray-900">{c.name} <span className="text-gray-600">({c.abbreviation})</span></td>
                    <td className="px-5 py-3"><PlanCell company={c} onSaved={reload} defaults={defaults} /></td>
                    <td className="px-5 py-3 text-right tabular-nums text-gray-900">{c.facilities}</td>
                    <td className="px-5 py-3 text-right tabular-nums text-gray-900">{c.people}</td>
                    <td className="px-5 py-3 text-right tabular-nums text-gray-900">{c.waiting}</td>
                    <td className="px-5 py-3 text-gray-700">{when(c.last_activity)}</td>
                    <td className="px-5 py-3"><Link href={`/ghg/admin/people?operator=${c.id}`} className="inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-2">Invite someone</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Loaded>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- access and invitations

export function AdminAccess() {
  return (
    <AdminOnly>
      <AccessInner />
    </AdminOnly>
  );
}

const INV_STATUS = { pending: "Waiting to be accepted", accepted: "Accepted", revoked: "Withdrawn", expired: "Expired" } as const;

function AccessInner() {
  const loadCompanies = useCallback((t: string) => adminApi.companies(t), []);
  const [companies] = useResource(loadCompanies);
  const loadInv = useCallback((t: string) => adminApi.invitations(t), []);
  const [inv, reloadInv] = useResource(loadInv);
  const loadPeople = useCallback((t: string) => adminApi.people(t), []);
  const [people, reloadPeople] = useResource(loadPeople);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<GhgRole>("data_entry");
  const preselected = useSearchParams().get("operator") ?? "";
  const [companyId, setCompanyId] = useState(preselected);
  const [confirmRole, setConfirmRole] = useState<string | null>(null);
  const { busy, error, notice, run } = useAct();
  const list = companies.kind === "ok" ? companies.data : [];
  const company = companyId;

  function invite(e: FormEvent) {
    e.preventDefault();
    void run(
      "invite",
      async (t) => {
        const out = await adminApi.invite(t, { email: email.trim(), role, companyId: role === "ghg_admin" ? undefined : company });
        setLast(out.granted ? "They already have an account, so the role is active now and they have been emailed." : "An invitation email is on its way with a link that works for 14 days.");
      },
      "",
      () => {
        setEmail("");
        reloadInv();
        reloadPeople();
      },
    );
  }
  const [lastMsg, setLast] = useState("");

  return (
    <div>
      <PageTitle eyebrow="Administrator area" title="Access and invitations">People can create an account, but nothing opens until you approve their company. You also invite an email address to a role at an operator, and they accept the invitation.</PageTitle>
      <Messages error={error} notice={notice ? lastMsg || notice : ""} />

      <AccessRequestsCard onDecided={() => { reloadPeople(); }} />

      <Card title="Invite someone" hint="If they already have a verified account, the role is given straight away. Otherwise they get an email with a link to create their account and accept.">
        <form onSubmit={invite} className="grid max-w-3xl grid-cols-1 gap-4 sm:grid-cols-2" noValidate>
          <div className="sm:col-span-2"><TextField label="Email address" name="invEmail" type="email" autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
          <SelectField label="Role" name="invRole" value={role} onChange={(e) => setRole(e.target.value as GhgRole)}>
            {(["data_entry", "reviewer", "approver", "read_only", "ghg_admin"] as GhgRole[]).map((r) => <option key={r} value={r}>{GHG_ROLE_LABELS[r]}</option>)}
          </SelectField>
          {role !== "ghg_admin" && (
            <SelectField label="Operator" name="invCompany" value={company} onChange={(e) => setCompanyId(e.target.value)}>
              <option value="">Choose an operator</option>
              {list.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </SelectField>
          )}
          <div className="sm:col-span-2 max-w-48"><Button type="submit" variant="ghg" loading={busy === "invite"} loadingLabel="Sending" disabled={!email.trim() || (role !== "ghg_admin" && !company)}>Send invitation</Button></div>
          {role !== "ghg_admin" && list.length === 0 && <p className="sm:col-span-2 text-sm text-gray-700">Add an operator first, under Operators.</p>}
        </form>
      </Card>

      <Card title="Invitations">
        <Loaded resource={inv} reload={reloadInv} empty={(d) => (d.length === 0 ? "No invitations yet." : null)}>
          {(rows) => (
            <ul className="divide-y divide-gray-200">
              {rows.map((i) => (
                <li key={i.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <p className="break-all text-base text-gray-900">{i.email}</p>
                    <p className="text-sm text-gray-700">{GHG_ROLE_LABELS[i.role]}{i.company_name ? ` at ${i.company_name}` : ""}. {INV_STATUS[i.status]}. Sent {when(i.last_sent_at ?? i.created_at)}.</p>
                  </div>
                  {(i.status === "pending" || i.status === "expired") && (
                    <div className="flex items-center gap-4">
                      <button type="button" disabled={!!busy} onClick={() => run(`re-${i.id}`, (t) => adminApi.resendInvitation(t, i.id), "A new invitation email is on its way.", reloadInv)} className="min-h-11 text-sm underline underline-offset-2 disabled:opacity-60">Send again</button>
                      <button type="button" disabled={!!busy} onClick={() => run(`rv-${i.id}`, (t) => adminApi.revokeInvitation(t, i.id), "The invitation is withdrawn.", reloadInv)} className="min-h-11 text-sm underline underline-offset-2 disabled:opacity-60">Withdraw</button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Loaded>
      </Card>

      <Card title="Who has access">
        <Loaded resource={people} reload={reloadPeople} empty={(d) => (d.length === 0 ? "Nobody has a role yet." : null)}>
          {(rows) => (
            <ul className="divide-y divide-gray-200">
              {rows.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <p className="break-all text-base text-gray-900">{p.email}</p>
                    <p className="text-sm text-gray-700">{GHG_ROLE_LABELS[p.role]}{p.company_name ? ` at ${p.company_name}` : ""}</p>
                  </div>
                  {confirmRole === p.id ? (
                    <div className="flex items-center gap-4">
                      <span className="text-sm text-gray-900">Remove {p.email} as {GHG_ROLE_LABELS[p.role].toLowerCase()}?</span>
                      <button type="button" disabled={!!busy} onClick={() => run(`rm-${p.id}`, (t) => adminApi.revokeRole(t, p.id), "The role is removed.", () => { setConfirmRole(null); reloadPeople(); })} className="min-h-11 text-sm font-semibold text-red-700 underline underline-offset-2">Yes, remove</button>
                      <button type="button" onClick={() => setConfirmRole(null)} className="min-h-11 text-sm underline underline-offset-2">Keep</button>
                    </div>
                  ) : (
                    <button type="button" onClick={() => setConfirmRole(p.id)} className="min-h-11 text-sm underline underline-offset-2">Remove access</button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Loaded>
      </Card>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- email log

export function AdminEmails() {
  return (
    <AdminOnly>
      <EmailsInner />
    </AdminOnly>
  );
}

const EMAIL_STATUS = { queued: "Waiting to send", sent: "Sent", failed: "Failed", skipped: "Not sent: no mail server" } as const;

function EmailsInner() {
  const [status, setStatus] = useState("");
  const load = useCallback((t: string) => adminApi.emails(t, status || undefined), [status]);
  const [res, reload] = useResource(load);
  const { busy, error, notice, run } = useAct();
  return (
    <div>
      <PageTitle eyebrow="Administrator area" title="Email log">Every email the product sends is recorded here. A failed email is tried again by itself up to five times. You can also send one again.</PageTitle>
      <Messages error={error} notice={notice} />
      <div className="mb-4 max-w-xs">
        <SelectField label="Show" name="emailStatus" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All emails</option>
          <option value="failed">Failed</option>
          <option value="skipped">Not sent: no mail server</option>
          <option value="queued">Waiting to send</option>
          <option value="sent">Sent</option>
        </SelectField>
      </div>
      <Loaded resource={res} reload={reload} empty={(d) => (d.length === 0 ? "No emails match." : null)}>
        {(rows) => (
          <ul className="divide-y divide-gray-200 overflow-hidden rounded-lg bg-white">
            {rows.map((m) => (
              <li key={m.id} className="flex flex-wrap items-start justify-between gap-3 px-5 py-4">
                <div className="min-w-0">
                  <p className="text-base text-gray-900">{m.subject}</p>
                  <p className="break-all text-sm text-gray-700">To {m.to_email}{m.company_name ? `, ${m.company_name}` : ""}. {when(m.created_at)}.</p>
                  {m.last_error && <p className="text-sm text-red-800">Last problem: {m.last_error}</p>}
                </div>
                <div className="flex items-center gap-4">
                  <span className={`rounded-full px-3 py-1 text-sm font-semibold ${m.status === "sent" ? "bg-ghg-50 text-ghg-800" : m.status === "failed" ? "bg-red-50 text-red-900" : "bg-amber-50 text-amber-900"}`}>{EMAIL_STATUS[m.status]}</span>
                  {(m.status === "failed" || m.status === "skipped") && (
                    <button type="button" disabled={!!busy} onClick={() => run(m.id, (t) => adminApi.resendEmail(t, m.id), "The email is queued to send again.", reload)} className="min-h-11 text-sm underline underline-offset-2 disabled:opacity-60">Send again</button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Loaded>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- audit trail

export function AdminAudit() {
  return (
    <AdminOnly>
      <AuditInner />
    </AdminOnly>
  );
}

function AuditInner() {
  const [companyId, setCompanyId] = useState("");
  const loadCompanies = useCallback((t: string) => adminApi.companies(t), []);
  const [companies] = useResource(loadCompanies);
  const load = useCallback((t: string) => adminApi.audit(t, companyId || undefined), [companyId]);
  const [res, reload] = useResource(load);
  return (
    <div>
      <PageTitle eyebrow="Administrator area" title="Audit trail">Who did what, and when, across every operator. Entries cannot be edited or removed.</PageTitle>
      <div className="mb-4 max-w-xs">
        <SelectField label="Operator" name="auditCompany" value={companyId} onChange={(e) => setCompanyId(e.target.value)}>
          <option value="">All operators</option>
          {(companies.kind === "ok" ? companies.data : []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </SelectField>
      </div>
      <Loaded resource={res} reload={reload} empty={(d) => (d.length === 0 ? "Nothing has been recorded yet." : null)}>
        {(rows) => (
          <ul className="divide-y divide-gray-200 overflow-hidden rounded-lg bg-white">
            {rows.map((a, i) => (
              <li key={`${a.at}-${i}`} className="px-5 py-3">
                <p className="text-base text-gray-900">{actionLabel(a.action)}</p>
                <p className="text-sm text-gray-700">{a.actor_email}{a.company_name ? `, ${a.company_name}` : ""}, {when(a.at)}{detailText(a.detail)}</p>
              </li>
            ))}
          </ul>
        )}
      </Loaded>
    </div>
  );
}

/** The plan a company is on. The administrator sets it after the commercial terms are agreed. Extra facilities are bought one by one. */
function PlanCell({ company, onSaved, defaults }: { company: AdminCompany; onSaved: () => void; defaults: { price: number | null; currency: "NGN" | "USD" } }) {
  const [plan, setPlan] = useState<PlanKey>(company.plan);
  const { busy, error, run } = useAct();
  const changed = plan !== company.plan;
  return (
    <div className="min-w-56 space-y-2">
      <SelectField label={`Plan for ${company.name}`} name={`plan-${company.id}`} value={plan} onChange={(e) => setPlan(e.target.value as PlanKey)}>
        {Object.entries(PLAN_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
      </SelectField>
      {company.requested_plan && company.requested_plan !== company.plan && <p className="text-sm text-gray-700">Asked for {PLAN_LABELS[company.requested_plan]}.</p>}
      {error && <p className="text-sm text-red-900">{error}</p>}
      {changed && <div className="max-w-28"><Button variant="secondary" loading={busy === "plan"} loadingLabel="Saving" onClick={() => void run("plan", (t) => setupApi.setPlan(t, company.id, { plan, extraFacilities: company.extra_facilities }), "Plan saved.", onSaved)}>Save plan</Button></div>}
      {company.plan === "operator" && <SubscriptionForm company={company} onSaved={onSaved} defaults={defaults} />}
    </div>
  );
}

/** The annual subscription, priced per asset. The administrator sets the number of assets and the price, and the term runs one year. */
function SubscriptionForm({ company, onSaved, defaults }: { company: AdminCompany; onSaved: () => void; defaults: { price: number | null; currency: "NGN" | "USD" } }) {
  const sub = company.subscription;
  const [assets, setAssets] = useState(sub ? String(sub.assets) : "");
  const [price, setPrice] = useState(sub ? String(sub.price_per_asset) : defaults.price === null ? "" : String(defaults.price));
  const [currency, setCurrency] = useState<string>(sub ? sub.currency : defaults.currency);
  const [start, setStart] = useState(new Date().toISOString().slice(0, 10));
  const { busy, error, run } = useAct();
  const total = Number(assets) > 0 && Number(price.replace(/,/g, "")) >= 0 ? Number(assets) * Number(price.replace(/,/g, "")) : null;
  return (
    <div className="space-y-2 rounded-lg bg-canvas p-3">
      <p className="text-sm font-semibold text-gray-900">Annual subscription</p>
      {sub ? <p className="text-sm text-gray-700">{sub.assets} {sub.assets === 1 ? "asset" : "assets"}, {sub.price_per_asset.toLocaleString("en-GB")} {sub.currency} each, to {sub.ends_on} ({sub.days_left >= 0 ? `${sub.days_left} days left` : "ended"}).</p> : <p className="text-sm text-gray-700">None yet. Until there is one, the plan allows 3 assets.</p>}
      <TextField label="Number of assets" name={`assets-${company.id}`} inputMode="numeric" value={assets} onChange={(e) => setAssets(e.target.value)} />
      <TextField label="Price per asset, per year" name={`price-${company.id}`} inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} />
      <SelectField label="Currency" name={`cur-${company.id}`} value={currency} onChange={(e) => setCurrency(e.target.value)}>
        <option value="USD">US dollars</option>
        <option value="NGN">Naira</option>
      </SelectField>
      <TextField label="Starts on" name={`start-${company.id}`} type="date" value={start} onChange={(e) => setStart(e.target.value)} />
      {total !== null && <p className="text-sm text-gray-900">Annual total: {total.toLocaleString("en-GB")} {currency}</p>}
      {error && <p className="text-sm text-red-900">{error}</p>}
      <div className="max-w-44"><Button variant="secondary" loading={busy === "sub"} loadingLabel="Saving" disabled={!assets || !price} onClick={() => void run("sub", (t) => controlApi.setSubscription(t, company.id, { assets: Number(assets), pricePerAsset: price, currency, startsOn: start }), "Subscription saved.", onSaved)}>Save subscription</Button></div>
    </div>
  );
}

const MODE_LABEL: Record<string, string> = { "": "Keep the template's own setting", warn: "Warning only", block: "Rejection (stops approval)", accept: "Accepted (not enforced)" };

/** For now approvals are lenient. Each check can be a warning, a rejection or accepted, and one button makes every check a warning. */
function RulesCard() {
  const load = useCallback((t: string) => controlApi.rules(t), []);
  const [res, reload] = useResource(load);
  const [pending, setPending] = useState<Record<string, string>>({});
  const { busy, error, notice, run } = useAct();
  return (
    <Loaded resource={res} reload={reload}>
      {(rows: RuleRow[]) => (
        <div className="space-y-4 rounded-lg bg-white p-5 sm:p-6">
          <p className="text-base text-gray-700">Each check can be a warning, which never stops an approval; a rejection, which stops approval until an approver waives it with a reason; or accepted, which means it is not enforced. With nothing chosen, a check keeps the setting the NUPRC template gives it. Every change is recorded.</p>
          <Messages error={error} notice={notice} />
          <div className="max-w-md"><Button variant="secondary" loading={busy === "lenient"} loadingLabel="Saving" onClick={() => void run("lenient", (t) => controlApi.saveRules(t, Object.fromEntries(rows.map((r) => [r.code, "warn" as RuleMode]))), "Every check is now a warning.", () => { setPending({}); reload(); })}>Make every check a warning</Button></div>
          <ul className="divide-y divide-gray-200">
            {rows.map((r) => {
              const value = pending[r.code] ?? r.mode ?? "";
              return (
                <li key={r.code} className="grid grid-cols-1 gap-2 py-3 sm:grid-cols-2 sm:items-end">
                  <div><p className="text-base font-semibold text-gray-900">{r.title}</p><p className="text-sm text-gray-700">Template setting: {r.template_severity === "block" ? "rejection" : "warning"}</p></div>
                  <SelectField label={`Setting for ${r.title}`} name={`mode-${r.code}`} value={value} onChange={(e) => setPending({ ...pending, [r.code]: e.target.value })}>
                    {Object.entries(MODE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </SelectField>
                </li>
              );
            })}
          </ul>
          <div className="max-w-48"><Button variant="ghg" loading={busy === "rules"} loadingLabel="Saving" disabled={Object.keys(pending).length === 0} onClick={() => void run("rules", (t) => controlApi.saveRules(t, Object.fromEntries(Object.entries(pending).map(([c, m]) => [c, m === "" ? null : (m as RuleMode)]))), "Saved. Quarters are checked this way from now on.", () => { setPending({}); reload(); })}>Save the settings</Button></div>
        </div>
      )}
    </Loaded>
  );
}

/** The reference list of upstream licence holders, read from NUPRC's public licence page, used to cross-check company names. */
function DirectoryCard() {
  const load = useCallback((t: string) => controlApi.directory(t), []);
  const [res, reload] = useResource(load);
  const [csv, setCsv] = useState("");
  const { busy, error, notice, run } = useAct();
  return (
    <Loaded resource={res} reload={reload}>
      {(d) => (
        <div className="space-y-3 rounded-lg bg-white p-5 sm:p-6">
          <p className="text-base text-gray-700">A company that signs up is compared with this list, and with the company register when a registry provider is set up. The list is read from NUPRC&apos;s public licence page only, and it is partial: most oil mining leases are not on that page.</p>
          <p className="text-base text-gray-900">{d.entries} entries, {d.withCompanyName} with a company name. {d.lastFetched ? `Last read ${new Date(d.lastFetched).toLocaleString("en-GB")}.` : "Not read yet."}</p>
          {d.sample.length > 0 && <p className="text-sm text-gray-700">For example: {d.sample.map((s) => `${s.company_name}${s.licence_kind ? ` (${s.licence_kind} ${s.licence_number})` : ""}`).join("; ")}.</p>}
          <Messages error={error} notice={notice} />
          <div className="max-w-64"><Button variant="secondary" loading={busy === "dir"} loadingLabel="Reading" onClick={() => void run("dir", (t) => controlApi.refreshDirectory(t), "The list was refreshed from NUPRC.", reload)}>Refresh from NUPRC</Button></div>
          <p className="text-sm text-gray-700">NUPRC&apos;s page only shows part of its list to an automatic reader. To add more, paste lines here, one per company: company name, licence kind (OML, OPL, PPL, PML or PEL), licence number.</p>
          <TextAreaField label="Licence holders to add" name="directoryCsv" rows={4} optional value={csv} onChange={(e) => setCsv(e.target.value)} />
          <div className="max-w-64"><Button variant="secondary" loading={busy === "csv"} loadingLabel="Adding" disabled={!csv.trim()} onClick={() => void run("csv", (t) => controlApi.importDirectory(t, csv), "Added.", () => { setCsv(""); reload(); })}>Add these licence holders</Button></div>
        </div>
      )}
    </Loaded>
  );
}
