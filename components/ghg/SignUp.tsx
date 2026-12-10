"use client";

import Link from "next/link";
import { useCallback, useState, type FormEvent } from "react";
import { SignInShell } from "@/components/auth/SignInShell";
import { Loaded, useResource } from "@/components/dashboard/resource";
import { Alert, Button, CheckboxField, isStrongPassword, PASSWORD_RULES, PasswordField, SelectField, StrengthMeter, TextField } from "@/components/ui/form";
import { ApiFailure, register } from "@/lib/api";
import { GHG_PLATFORM_NAME, JOB_ROLE_LABELS, PLAN_LABELS, requestApi, type AccessRequestRow } from "@/lib/ghg";
import { getToken } from "@/lib/session";
import { Card } from "./ui";

const KEY = "ghg-signup";
const roles = Object.entries(JOB_ROLE_LABELS);
// The shared Impact Driver account only knows four organisation roles. Our own, finer role is kept on the company request.
const ACCOUNT_ROLE: Record<string, string> = { compliance_hse: "analyst", operations: "manager", consultant: "analyst", executive: "executive", other: "other" };
const NOTE = "Anyone can create an account. Your company is opened for filing only after the administrator checks it.";

/** What the person typed at sign-up, so the company step starts filled in. */
function remembered() {
  const start = { companyName: "", jobRole: "compliance_hse" };
  try {
    const saved = JSON.parse(window.localStorage.getItem(KEY) ?? "null") as { companyName?: string; jobRole?: string } | null;
    if (saved) return { companyName: saved.companyName ?? "", jobRole: saved.jobRole && saved.jobRole in JOB_ROLE_LABELS ? saved.jobRole : start.jobRole };
  } catch {
    // start empty
  }
  return start;
}

/** Stage 1 of sign-up: the account. The company is set up after sign-in, once the person has an account and a reason to share it. */
export function GhgSignUp() {
  const [f, setF] = useState({ firstName: "", lastName: "", email: "", password: "", companyName: "", jobRole: "compliance_hse" });
  const [agreed, setAgreed] = useState(false);
  const [show, setShow] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const ready = f.firstName.trim() && f.lastName.trim() && /\S+@\S+\.\S+/.test(f.email) && f.companyName.trim().length >= 2 && isStrongPassword(f.password) && agreed;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!ready || busy) return;
    setBusy(true);
    setError("");
    try {
      await register({ firstName: f.firstName.trim(), lastName: f.lastName.trim(), email: f.email.trim(), password: f.password, organizationName: f.companyName.trim(), organizationSize: "small", organizationRole: ACCOUNT_ROLE[f.jobRole] ?? "other" });
      try {
        window.localStorage.setItem(KEY, JSON.stringify({ companyName: f.companyName.trim(), jobRole: f.jobRole }));
      } catch {
        // the company step simply asks again
      }
      setShow(f.email.trim());
    } catch (err) {
      setError(err instanceof ApiFailure ? (Object.values(err.fieldErrors)[0] ?? err.message) : "Something went wrong. Try again.");
      setBusy(false);
    }
  }

  return (
    <SignInShell>
      <h1 className="text-center text-3xl font-semibold tracking-tight text-gray-900 sm:text-4xl">Create your account</h1>
      <p className="mx-auto mt-1 max-w-md text-center text-sm text-gray-800 sm:text-base">{GHG_PLATFORM_NAME}. Takes about a minute. You set up your company on the next screen.</p>
      {show ? (
        <div className="mt-5 space-y-3">
          <Alert tone="success">Your account is created. We sent a verification link to {show}. Open it, then sign in to set up your company.</Alert>
          <Link href="/ghg/sign-in" className="flex h-12 items-center justify-center rounded-lg bg-primary-700 text-base font-semibold text-white hover:bg-primary-900">Go to sign in</Link>
        </div>
      ) : (
        <form onSubmit={submit} noValidate className="mt-5 space-y-3">
          {error && <Alert>{error}</Alert>}
          <div className="grid grid-cols-2 gap-3">
            <TextField label="First name" name="firstName" autoComplete="given-name" value={f.firstName} onChange={set("firstName")} />
            <TextField label="Last name" name="lastName" autoComplete="family-name" value={f.lastName} onChange={set("lastName")} />
          </div>
          <TextField label="Work email" name="email" type="email" autoComplete="email" inputMode="email" value={f.email} onChange={set("email")} />
          <PasswordField label="Password" name="password" autoComplete="new-password" value={f.password} onChange={set("password")} />
          <StrengthMeter password={f.password} />
          <p className="text-sm text-gray-700">{PASSWORD_RULES.map((r) => r.label).join(", ")}.</p>
          <TextField label="Company name" name="companyName" autoComplete="organization" value={f.companyName} onChange={set("companyName")} />
          <SelectField label="Your role" name="jobRole" value={f.jobRole} onChange={set("jobRole")}>
            {roles.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </SelectField>
          <CheckboxField label="I agree to the terms of use and have read the privacy notice." checked={agreed} onChange={setAgreed} disabled={busy} />
          <Button type="submit" variant="dark" loading={busy} loadingLabel="Creating" disabled={!ready}>Create account</Button>
          <p className="text-center text-sm text-gray-800">Already have an account? <Link href="/ghg/sign-in" className="font-semibold underline underline-offset-2">Sign in</Link></p>
          <p className="text-center text-sm text-gray-700">{NOTE}</p>
        </form>
      )}
    </SignInShell>
  );
}

/** Stage 2, shown inside the product to someone with an account and no company yet. Nothing opens until the administrator approves. */
export function RequestCompany() {
  const load = useCallback((t: string) => requestApi.mine(t), []);
  const [res, reload] = useResource(load);
  const [f, setF] = useState(() => ({ ...remembered(), licenceType: "OML", licenceNumber: "", registrationNumber: "" }));
  const [agreed, setAgreed] = useState(false);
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
      await requestApi.submit(token, { ...f, licenceType: f.licenceNumber.trim() ? f.licenceType : undefined, acceptedTerms: agreed });
      reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Loaded resource={res} reload={reload}>
      {({ request }) =>
        request && request.status === "pending" ? (
          <section className="max-w-xl space-y-3">
            <h1 className="text-2xl font-semibold tracking-tight text-gray-900">Waiting for approval</h1>
            <p className="text-base text-gray-700">We have your request to set up {request.company_name}. The administrator checks the company and licence details first. You can sign in again later to see the answer.</p>
          </section>
        ) : (
          <section className="max-w-xl space-y-3">
            <h1 className="text-2xl font-semibold tracking-tight text-gray-900">Set up your company</h1>
            {request?.status === "rejected" && <Alert>Your last request was declined{request.decision_note ? `: ${request.decision_note}` : "."} You can correct the details and ask again.</Alert>}
            <p className="text-base text-gray-700">Tell us which company you report for. The administrator checks it before filing opens. Ask for operational data only comes later, inside the product.</p>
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
              <TextField label="Company registration number" name="registrationNumber" optional value={f.registrationNumber} onChange={set("registrationNumber")} />
              <CheckboxField label="I agree to the terms of use and have read the privacy notice." checked={agreed} onChange={setAgreed} disabled={busy} />
              <div className="max-w-64"><Button type="submit" variant="dark" loading={busy} loadingLabel="Sending" disabled={!agreed || f.companyName.trim().length < 2}>Ask for approval</Button></div>
            </form>
          </section>
        )
      }
    </Loaded>
  );
}

/** The administrator's list of companies waiting to be opened. */
export function AccessRequestsCard({ onDecided }: { onDecided: () => void }) {
  const load = useCallback((t: string) => requestApi.list(t, "pending"), []);
  const [res, reload] = useResource(load);
  const [open, setOpen] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [note, setNote] = useState("");
  const [plan, setPlan] = useState("explore");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function decide(r: AccessRequestRow, approve: boolean) {
    const token = getToken();
    if (!token || busy) return;
    setBusy(true);
    setError("");
    try {
      await requestApi.decide(token, r.id, { approve, abbreviation: approve ? code.trim() : undefined, note: note.trim() || undefined, plan: approve ? plan : undefined });
      setOpen(null);
      setCode("");
      setNote("");
      reload();
      onDecided();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card title="Companies waiting to be set up" hint="Someone signed up and asked for their company to be opened. Check the licence and registration details, then approve or decline. Approving creates the operator and gives that person the data entry role.">
      <Loaded resource={res} reload={reload}>
        {(rows) =>
          rows.length === 0 ? (
            <p className="text-base text-gray-700">Nobody is waiting.</p>
          ) : (
            <ul className="divide-y divide-gray-200">
              {rows.map((r) => (
                <li key={r.id} className="space-y-2 py-4 first:pt-0 last:pb-0">
                  <p className="text-base font-semibold text-gray-900">{r.company_name}</p>
                  <p className="text-sm text-gray-700">{r.full_name ? `${r.full_name}, ` : ""}{r.email}. {JOB_ROLE_LABELS[r.job_role] ?? r.job_role}.</p>
                  <p className="text-sm text-gray-700">{r.licence_number ? `${r.licence_type ?? "Licence"} ${r.licence_number}. ` : "No licence given. "}{r.registration_number ? `Registration ${r.registration_number}.` : "No registration number given."}</p>
                  {open === r.id ? (
                    <div className="max-w-xl space-y-3">
                      {error && <Alert>{error}</Alert>}
                      <TextField label="Short code for the company" name={`code-${r.id}`} value={code} onChange={(e) => setCode(e.target.value)} />
                      <SelectField label="Plan to start on" name={`plan-${r.id}`} value={plan} onChange={(e) => setPlan(e.target.value)}>
                        {Object.entries(PLAN_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                      </SelectField>
                      <TextField label="Note (needed if you decline)" name={`note-${r.id}`} optional value={note} onChange={(e) => setNote(e.target.value)} />
                      <div className="flex flex-wrap gap-3">
                        <Button type="button" variant="dark" loading={busy} loadingLabel="Saving" disabled={!code.trim()} onClick={() => void decide(r, true)}>Approve and open</Button>
                        <Button type="button" variant="secondary" disabled={busy || !note.trim()} onClick={() => void decide(r, false)}>Decline</Button>
                        <Button type="button" variant="secondary" disabled={busy} onClick={() => setOpen(null)}>Cancel</Button>
                      </div>
                    </div>
                  ) : (
                    <div className="max-w-48"><Button type="button" variant="secondary" onClick={() => { setOpen(r.id); setError(""); }}>Review request</Button></div>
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
