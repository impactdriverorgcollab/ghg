"use client";

import Link from "next/link";
import { useCallback, useState, type FormEvent } from "react";
import { Loaded, useResource } from "@/components/dashboard/resource";
import { Alert, Button, CheckboxField, PasswordField, SelectField, TextField } from "@/components/ui/form";
import { ApiFailure, register } from "@/lib/api";
import { controlApi, GHG_PLATFORM_NAME, JOB_ROLE_LABELS, PLAN_LABELS, requestApi, type AccessRequestRow } from "@/lib/ghg";
import { getToken } from "@/lib/session";
import { Card } from "./ui";

const KEY = "ghg-signup";
const roles = Object.entries(JOB_ROLE_LABELS);
// The shared Impact Driver account only knows four organisation roles. Our own, finer role is kept on the company.
const ACCOUNT_ROLE: Record<string, string> = { compliance_hse: "analyst", operations: "manager", consultant: "analyst", executive: "executive", other: "other" };

// Personal mail providers. The same list is checked on the server.
const PERSONAL = new Set(["gmail.com", "googlemail.com", "yahoo.com", "yahoo.co.uk", "ymail.com", "hotmail.com", "hotmail.co.uk", "outlook.com", "live.com", "msn.com", "icloud.com", "me.com", "mac.com", "aol.com", "proton.me", "protonmail.com", "gmx.com", "gmx.net", "zoho.com", "mail.com", "yandex.com"]);

function TermsLabel() {
  return (
    <span>
      I agree to the <Link href="/ghg/terms" target="_blank" className="font-semibold text-primary-700 underline underline-offset-2">terms of use</Link> and have read the <Link href="/ghg/privacy" target="_blank" className="font-semibold text-primary-700 underline underline-offset-2">privacy notice</Link>.
    </span>
  );
}

const POINTS = [
  "Forms that follow the NUPRC inventory template, field by field",
  "Checks that catch missing data and wrong totals before you submit",
  "A review and sign-off step for your responsible officer",
];

/** Splits one "full name" box into the first and last name the account needs. Needs at least two words. */
function splitName(full: string) {
  const parts = full.trim().split(/\s+/).filter(Boolean);
  if (parts.length < 2) return null;
  return { firstName: parts.slice(0, -1).join(" "), lastName: parts[parts.length - 1] };
}

/**
 * The sign-up page, following the client's design: a deep green panel on the left that says what the product is for, and a short
 * card on the right. Only the account is made here. The company is set up on the next screen, once the person has an account.
 * The product stays neutral: no company name or logo.
 */
export function GhgSignUp() {
  const [f, setF] = useState({ fullName: "", email: "", password: "", companyName: "", jobRole: "compliance_hse" });
  const [agreed, setAgreed] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [done, setDone] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    const found: Record<string, string> = {};
    const name = splitName(f.fullName);
    if (!name) found.fullName = "Enter your first and last name.";
    if (!/\S+@\S+\.\S+/.test(f.email)) found.email = "Enter a valid email address, like name@yourcompany.com.";
    else if (PERSONAL.has(f.email.trim().toLowerCase().split("@")[1] ?? "")) found.email = "Use your work email address. A personal address such as Gmail cannot set up a company. If a colleague already set your company up, ask them to invite you.";
    if (f.password.length < 12) found.password = "Use at least 12 characters.";
    else if (!/[a-z]/.test(f.password) || !/[A-Z]/.test(f.password) || !/\d/.test(f.password) || !/[^A-Za-z0-9]/.test(f.password)) found.password = "Use an uppercase letter, a lowercase letter, a number and a symbol.";
    if (f.companyName.trim().length < 3) found.companyName = "Enter your registered company name.";
    if (!agreed) found.terms = "Agree to the terms of use and the privacy notice to continue.";
    setErrors(found);
    if (Object.keys(found).length > 0 || !name) return;
    setBusy(true);
    setError("");
    try {
      await register({ ...name, email: f.email.trim(), password: f.password, organizationName: f.companyName.trim(), organizationSize: "small", organizationRole: ACCOUNT_ROLE[f.jobRole] ?? "other" });
      try {
        window.localStorage.setItem(KEY, JSON.stringify({ companyName: f.companyName.trim(), jobRole: f.jobRole, terms: true }));
      } catch {
        // the company step simply asks again
      }
      setDone(f.email.trim());
    } catch (err) {
      setError(err instanceof ApiFailure ? (Object.values(err.fieldErrors)[0] ?? err.message) : "Something went wrong. Try again.");
      setBusy(false);
    }
  }

  return (
    <main className="grid min-h-dvh bg-canvas lg:grid-cols-2">
      <aside className="hidden flex-col justify-center bg-primary-900 px-12 text-white lg:flex xl:px-24">
        <p className="mb-10 text-xl font-semibold">{GHG_PLATFORM_NAME}</p>
        <h1 className="max-w-md text-4xl font-semibold leading-tight tracking-tight">Prepare your NUPRC emissions reports in one place</h1>
        <p className="mt-5 max-w-md text-base leading-relaxed text-primary-300">Enter your data once, check it against the NUPRC templates, and produce the Excel file and draft report for your quarterly filing.</p>
        <ol className="mt-8 max-w-md space-y-4">
          {POINTS.map((p, i) => (
            <li key={p} className="flex items-start gap-3 text-base">
              <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-full bg-primary-600 text-sm font-semibold text-white">{i + 1}</span>
              <span>{p}</span>
            </li>
          ))}
        </ol>
      </aside>
      <section className="flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-md">
          <p className="mb-6 text-center text-xl font-semibold text-gray-900 lg:hidden">{GHG_PLATFORM_NAME}</p>
          <div className="rounded-2xl border border-gray-200 bg-white p-6 sm:p-8">
            <h2 className="text-2xl font-semibold tracking-tight text-gray-900">Create your free account</h2>
            <p className="mt-1 text-base text-gray-700">Takes about a minute. You set up your company on the next screen.</p>
            {done ? (
              <div className="mt-6 space-y-4">
                <Alert tone="success">Your account is created. We sent a verification link to {done}. Open it, then sign in to set up your company.</Alert>
                <Link href="/ghg/sign-in" className="flex h-12 items-center justify-center rounded-lg bg-primary-700 text-base font-semibold text-white transition-colors hover:bg-primary-900">Go to sign in</Link>
              </div>
            ) : (
              <form onSubmit={submit} noValidate className="mt-6 space-y-4">
                {error && <Alert>{error}</Alert>}
                <TextField large label="Full name" name="fullName" autoComplete="name" placeholder="Your full name" value={f.fullName} onChange={set("fullName")} error={errors.fullName} />
                <TextField large label="Work email" name="email" type="email" autoComplete="email" inputMode="email" placeholder="name@yourcompany.com" hint="Use your company address. We use it to confirm your organisation." value={f.email} onChange={set("email")} error={errors.email} />
                <PasswordField large label="Password" name="password" autoComplete="new-password" placeholder="At least 12 characters" value={f.password} onChange={set("password")} error={errors.password} />
                <TextField large label="Company name" name="companyName" autoComplete="organization" placeholder="Registered company name" value={f.companyName} onChange={set("companyName")} error={errors.companyName} />
                <div>
                  <SelectField label="Your role" name="jobRole" value={f.jobRole} onChange={set("jobRole")}>
                    {roles.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </SelectField>
                  <p className="mt-1.5 text-sm text-gray-600">Options: compliance or HSE, operations, consultant, executive, other.</p>
                </div>
                <div>
                  <CheckboxField label={<TermsLabel />} checked={agreed} onChange={setAgreed} disabled={busy} />
                  {errors.terms && <p role="alert" className="text-sm text-red-700">{errors.terms}</p>}
                </div>
                <Button type="submit" variant="dark" loading={busy} loadingLabel="Creating">Create account</Button>
                <p className="text-center text-base text-gray-800">Already have an account? <Link href="/ghg/sign-in" className="font-semibold text-primary-700 underline underline-offset-2">Sign in</Link></p>
              </form>
            )}
          </div>
        </div>
      </section>
    </main>
  );
}

/** What the person typed at sign-up, so the company step starts filled in. */
function remembered() {
  const start = { companyName: "", jobRole: "compliance_hse", terms: false };
  try {
    const saved = JSON.parse(window.localStorage.getItem(KEY) ?? "null") as { companyName?: string; jobRole?: string; terms?: boolean } | null;
    if (saved) return { companyName: saved.companyName ?? "", jobRole: saved.jobRole && saved.jobRole in JOB_ROLE_LABELS ? saved.jobRole : start.jobRole, terms: saved.terms === true };
  } catch {
    // start empty
  }
  return start;
}

/**
 * Stage 2, shown first after sign-in to someone with an account and no company: set the company up. The company exists at once on
 * the free plan, so they can explore and enter data straight away. Filing features turn on after the administrator checks the company.
 */
export function RequestCompany({ client = false }: { client?: boolean }) {
  const [f, setF] = useState(() => ({ ...remembered(), licenceType: "OML", licenceNumber: "", registrationNumber: "", taxId: "" }));
  const [agreed, setAgreed] = useState(() => remembered().terms);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  async function submit(e: FormEvent) {
    e.preventDefault();
    const token = getToken();
    if (!token || busy) return;
    setBusy(true);
    setError("");
    try {
      const made = await requestApi.submit(token, { companyName: f.companyName, jobRole: f.jobRole, licenceType: f.licenceNumber.trim() ? f.licenceType : undefined, licenceNumber: f.licenceNumber, registrationNumber: f.registrationNumber, taxId: f.taxId, acceptedTerms: agreed });
      try {
        window.localStorage.setItem("ghg.company", made.companyId);
      } catch {
        // the first company in the list is shown instead
      }
      // A full load, so the menu and the company list are read again for the new company.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- a full load on purpose, so the menu and company list are read again
      window.location.href = "/ghg/setup";
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Try again.");
      setBusy(false);
    }
  }

  return (
    <section className="max-w-xl space-y-3">
      <h1 className="text-2xl font-semibold tracking-tight text-gray-900">{client ? "Add a client company" : "Set up your company"}</h1>
      {client && <p className="text-base text-gray-700">Each client company is its own record. Its data stays separate from your other clients, and the client&apos;s own people can be invited to it.</p>}
      {!client && <p className="text-base text-gray-700">Start here. Tell us which company you report for. You can explore the platform and enter data straight away. We check your company and licence details before the filing-ready Excel, the draft report and sign-off turn on. You can add the rest of the setup on the next screens and finish later.</p>}
      <form onSubmit={submit} noValidate className="space-y-4">
        {error && <Alert>{error}</Alert>}
        <TextField label="Registered company name" name="companyName" value={f.companyName} onChange={set("companyName")} />
        <SelectField label="Your role" name="jobRole" value={f.jobRole} onChange={set("jobRole")}>
          {roles.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </SelectField>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <SelectField label="Licence type" name="licenceType" optional value={f.licenceType} onChange={set("licenceType")}>
            <option value="OML">OML</option>
            <option value="OPL">OPL</option>
            <option value="PPL">PPL</option>
          </SelectField>
          <TextField label="Licence number" name="licenceNumber" optional value={f.licenceNumber} onChange={set("licenceNumber")} />
        </div>
        <TextField label="Company registration number (RC)" name="registrationNumber" hint="Compulsory. As on your CAC certificate." value={f.registrationNumber} onChange={set("registrationNumber")} />
        <TextField label="Tax Identification Number (TIN)" name="taxId" hint="Compulsory. As issued by the tax authority." value={f.taxId} onChange={set("taxId")} />
        <CheckboxField label={<TermsLabel />} checked={agreed} onChange={setAgreed} disabled={busy} />
        <div className="max-w-64"><Button type="submit" variant="dark" loading={busy} loadingLabel="Setting up" disabled={!agreed || f.companyName.trim().length < 2 || !f.registrationNumber.trim() || !f.taxId.trim()}>{client ? "Add client company" : "Set up my company"}</Button></div>
      </form>
    </section>
  );
}

/** The administrator's list of companies that set themselves up and are waiting to be checked. */
export function AccessRequestsCard({ onDecided }: { onDecided: () => void }) {
  const load = useCallback((t: string) => requestApi.list(t, "pending"), []);
  const [res, reload] = useResource(load);
  const [open, setOpen] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [plan, setPlan] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function decide(r: AccessRequestRow, approve: boolean) {
    const token = getToken();
    if (!token || busy) return;
    setBusy(true);
    setError("");
    try {
      await requestApi.decide(token, r.id, { approve, note: note.trim() || undefined, plan: approve && plan ? plan : undefined });
      setOpen(null);
      setNote("");
      setPlan("");
      reload();
      onDecided();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card title="Companies to verify" hint="These companies set themselves up and are on the free plan. They can already enter data. Check the licence and registration details, then verify the company to turn on its filing-ready Excel, draft report and sign-off. If you cannot verify it, say why and the person is told.">
      <Loaded resource={res} reload={reload}>
        {(rows) =>
          rows.length === 0 ? (
            <p className="text-base text-gray-700">No company is waiting to be checked.</p>
          ) : (
            <ul className="divide-y divide-gray-200">
              {rows.map((r) => (
                <li key={r.id} className="space-y-2 py-4 first:pt-0 last:pb-0">
                  <p className="text-base font-semibold text-gray-900">{r.company_name}</p>
                  <p className="text-sm text-gray-700">{r.full_name ? `${r.full_name}, ` : ""}{r.email}. {JOB_ROLE_LABELS[r.job_role] ?? r.job_role}. Plan: {PLAN_LABELS[r.plan ?? "explore"]}.</p>
                  <p className="text-sm text-gray-700">{r.licence_number ? `${r.licence_type ?? "Licence"} ${r.licence_number}. ` : "No licence given. "}{r.registration_number ? `Registration ${r.registration_number}. ` : "No registration number given. "}{r.tax_id ? `TIN ${r.tax_id}.` : "No TIN given."}</p>
                  <RegistryResult row={r} onChecked={reload} />
                  {open === r.id ? (
                    <div className="max-w-xl space-y-3">
                      {error && <Alert>{error}</Alert>}
                      <SelectField label="Move to a plan (optional)" name={`plan-${r.id}`} optional value={plan} onChange={(e) => setPlan(e.target.value)}>
                        <option value="">Keep the current plan</option>
                        {Object.entries(PLAN_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                      </SelectField>
                      <TextField label="Note (needed if you cannot verify)" name={`note-${r.id}`} optional value={note} onChange={(e) => setNote(e.target.value)} />
                      <div className="flex flex-wrap gap-3">
                        <Button type="button" variant="dark" loading={busy} loadingLabel="Saving" onClick={() => void decide(r, true)}>Verify company</Button>
                        <Button type="button" variant="secondary" disabled={busy || !note.trim()} onClick={() => void decide(r, false)}>Cannot verify</Button>
                        <Button type="button" variant="secondary" disabled={busy} onClick={() => setOpen(null)}>Cancel</Button>
                      </div>
                    </div>
                  ) : (
                    <div className="max-w-48"><Button type="button" variant="secondary" onClick={() => { setOpen(r.id); setError(""); }}>Review company</Button></div>
                  )}
                </li>
              ))}
            </ul>
          )
        }
      </Loaded>
    </Card>
  );
}

/** What the registers said about this company, with a button to ask again. It informs the administrator. A person still verifies. */
function RegistryResult({ row, onChecked }: { row: AccessRequestRow; onChecked: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function run() {
    const token = getToken();
    if (!token || busy || !row.company_id) return;
    setBusy(true);
    setError("");
    try {
      await controlApi.registryCheck(token, row.company_id);
      onChecked();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }
  const r = row.registry_check;
  return (
    <div className="space-y-1 rounded-lg bg-canvas px-4 py-3">
      <p className="text-sm font-semibold text-gray-900">Registry check</p>
      {r ? <ul className="list-disc space-y-0.5 pl-5 text-sm text-gray-800">{r.notes.map((n) => <li key={n}>{n}</li>)}</ul> : <p className="text-sm text-gray-700">Not checked yet.</p>}
      {error && <p className="text-sm text-red-900">{error}</p>}
      <div className="max-w-56"><Button type="button" variant="secondary" loading={busy} loadingLabel="Checking" onClick={() => void run()}>{r ? "Check again" : "Check the registers"}</Button></div>
      <ManualRegistry row={row} onChecked={onChecked} />
    </div>
  );
}

/** The CAC public search cannot be read by a program, so the administrator looks it up there and records what it showed. */
function ManualRegistry({ row, onChecked }: { row: AccessRequestRow; onChecked: () => void }) {
  const m = row.registry_manual;
  const [open, setOpen] = useState(false);
  const [v, setV] = useState({ nameShown: "", rcShown: "", status: "", note: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function save() {
    const token = getToken();
    if (!token || busy || !row.company_id) return;
    setBusy(true);
    setError("");
    try {
      await controlApi.registryManual(token, row.company_id, v);
      setOpen(false);
      onChecked();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="mt-3 space-y-2 border-t border-gray-200 pt-3">
      <p className="text-sm font-semibold text-gray-900">Looked up by hand at the CAC public search</p>
      {m ? (
        <p className="text-sm text-gray-800">
          The register showed {m.nameShown}, RC {m.rcShown}{m.status ? `, status ${m.status}` : ""}. The name {m.nameMatches ? "matches" : "does not match"} and the RC number {m.rcMatches ? "matches" : "does not match"} what the company gave. Recorded {new Date(m.checkedAt).toLocaleDateString("en-GB")}.{m.note ? ` Note: ${m.note}` : ""}
        </p>
      ) : (
        <p className="text-sm text-gray-700">Not done. Look the company up at search.cac.gov.ng, then record what it shows here.</p>
      )}
      {open ? (
        <div className="space-y-3">
          <TextField label="Company name as the register shows it" name={`man-name-${row.id}`} value={v.nameShown} onChange={(e) => setV({ ...v, nameShown: e.target.value })} />
          <TextField label="RC number the register shows" name={`man-rc-${row.id}`} value={v.rcShown} onChange={(e) => setV({ ...v, rcShown: e.target.value })} />
          <TextField label="Status the register shows" name={`man-status-${row.id}`} optional value={v.status} onChange={(e) => setV({ ...v, status: e.target.value })} />
          <TextField label="Note" name={`man-note-${row.id}`} optional value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} />
          {error && <p role="alert" className="text-sm text-red-900">{error}</p>}
          <div className="flex gap-3">
            <div className="w-40"><Button type="button" variant="ghg" loading={busy} loadingLabel="Saving" onClick={() => void save()}>Save what it showed</Button></div>
            <div className="w-32"><Button type="button" variant="secondary" onClick={() => setOpen(false)}>Cancel</Button></div>
          </div>
        </div>
      ) : (
        <div className="max-w-56"><Button type="button" variant="secondary" onClick={() => setOpen(true)}>{m ? "Record again" : "Record what it showed"}</Button></div>
      )}
    </div>
  );
}
