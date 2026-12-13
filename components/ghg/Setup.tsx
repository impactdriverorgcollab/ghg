"use client";

import { useCallback, useId, useState, type FormEvent } from "react";
import { Loaded, useResource } from "@/components/dashboard/resource";
import { Alert, Button, SelectField, TextField } from "@/components/ui/form";
import { ghg, GhgFailure, PLAN_LABELS, setupApi, type CompanySetup, type FacilityImportReport, type PlanKey } from "@/lib/ghg";
import { getToken } from "@/lib/session";
import Link from "next/link";
import { CompanyGate } from "./CompanyGate";
import { RequestCompany } from "./SignUp";
import { TeamCard } from "./Team";
import { useGhg } from "./GhgContext";
import { Card, FileButton, PageTitle, ReadOnlyNotice } from "./ui";

const STEPS = [
  { key: "company", title: "Company", hint: "Type and registration" },
  { key: "licences", title: "Licences and facilities", hint: "What you report on" },
  { key: "reporting", title: "Reporting setup", hint: "Method and boundary" },
  { key: "plan", title: "Team and plan", hint: "People and plan" },
] as const;

const TYPE = { operator: "Operator", jv_partner: "Joint venture partner", service_company: "Service company", consultant: "Consultant" };
const BOUNDARY = { equity_share: "Equity share", operational_control: "Operational control" };
const METHOD = { ipcc_tier_1: "IPCC Tier 1", ipcc_tier_2: "IPCC Tier 2", ipcc_tier_3: "IPCC Tier 3", ogmp_level_1: "OGMP level 1", ogmp_level_2: "OGMP level 2", ogmp_level_3: "OGMP level 3", ogmp_level_4: "OGMP level 4", ogmp_level_5: "OGMP level 5" };
const TODAY = { spreadsheets: "Spreadsheets", consultant: "A consultant", another_system: "Another system" };
const NEED = { inventory_report: "Quarterly inventory report", management_plan: "Emissions management plan", flare_reporting: "Flare reporting", all: "All of these" };

/** Company setup in four steps, following the client's screens. Each step saves on its own, and every answer is optional until given. */
export function Setup() {
  return <CompanyGate>{(companyId) => <Inner companyId={companyId} />}</CompanyGate>;
}

function Inner({ companyId }: { companyId: string }) {
  const { canWrite } = useGhg();
  const [step, setStep] = useState<(typeof STEPS)[number]["key"]>("company");
  // The page reloads after a save, which clears each step, so the confirmation is kept here.
  const [notice, setNotice] = useState("");
  const load = useCallback((t: string) => setupApi.get(t, companyId), [companyId]);
  const [res, reload] = useResource(load);
  const done = (m: string) => {
    setNotice(m);
    reload();
  };
  const at = STEPS.findIndex((s) => s.key === step);
  const go = (k: (typeof STEPS)[number]["key"]) => {
    setNotice("");
    setStep(k);
  };

  return (
    <div>
      <PageTitle eyebrow="Company" title="Company setup">Tell us how your company reports. Setup saves as you go and you can finish later. Nothing here is needed to start entering figures.</PageTitle>
      {!canWrite && <ReadOnlyNotice />}
      <nav aria-label="Setup steps" className="mb-6 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {STEPS.map((s, i) => (
          <button key={s.key} type="button" onClick={() => go(s.key)} aria-current={s.key === step ? "step" : undefined} className={`min-h-11 rounded-lg px-3 py-2 text-left ${s.key === step ? "bg-primary-700 text-white" : "bg-white text-gray-900 hover:bg-gray-100"}`}>
            <span className="block text-sm font-semibold">{i + 1}. {s.title}</span>
            <span className={`block text-sm ${s.key === step ? "text-primary-50" : "text-gray-700"}`}>{s.hint}</span>
          </button>
        ))}
      </nav>
      {notice && <div className="mb-4"><Alert tone="success">{notice}</Alert></div>}
      <Loaded resource={res} reload={reload}>
        {(d) => (
          <>
            {step === "company" && <CompanyStep companyId={companyId} d={d} canWrite={canWrite} onSaved={done} />}
            {step === "licences" && <LicencesStep companyId={companyId} d={d} canWrite={canWrite} onChanged={done} />}
            {step === "reporting" && <ReportingStep companyId={companyId} d={d} canWrite={canWrite} onSaved={done} />}
            {step === "plan" && <PlanStep companyId={companyId} d={d} canWrite={canWrite} onChanged={done} />}
          </>
        )}
      </Loaded>
      <p className="mb-4 rounded-lg bg-blue-50 px-4 py-3 text-base text-blue-950"><span className="font-semibold">What happens next:</span> we check your company and licence details before filing features turn on. You can still explore and enter data while we check.</p>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <div className="w-28"><Button variant="secondary" disabled={at === 0} onClick={() => go(STEPS[at - 1].key)}>Back</Button></div>
        <div className="w-28"><Button variant="ghg" disabled={at === STEPS.length - 1} onClick={() => go(STEPS[at + 1].key)}>Continue</Button></div>
        <Link href="/ghg" onClick={() => { try { window.sessionStorage.setItem("ghg.setup.later", "1"); } catch { /* the setup is offered again next time */ } }} className="inline-flex min-h-11 items-center px-2 text-base underline underline-offset-2">Save and finish later</Link>
      </div>
    </div>
  );
}

function useAct() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const run = async (fn: (t: string) => Promise<unknown>, after?: () => void) => {
    const token = getToken();
    if (!token || busy) return;
    setBusy(true);
    setError("");
    setSaved(false);
    try {
      await fn(token);
      setSaved(true);
      after?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, saved, run };
}

function Choice({ name, label, value, options, onChange, disabled }: { name: string; label: string; value: string; options: Record<string, string>; onChange: (v: string) => void; disabled: boolean }) {
  return (
    <SelectField label={label} name={name} optional value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)}>
      <option value="">Not entered</option>
      {Object.entries(options).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
    </SelectField>
  );
}

interface StepProps { companyId: string; d: CompanySetup; canWrite: boolean }

function useForm(d: CompanySetup) {
  const c = d.company;
  const s = (v: string | number | null) => (v === null ? "" : String(v));
  const [f, setF] = useState({
    companyType: s(c.company_type), registrationNumber: s(c.registration_number), taxId: s(c.tax_id), reportingBoundary: s(c.reporting_boundary), currentMethod: s(c.current_method),
    reportsToday: s(c.reports_today), mainNeed: s(c.main_need), expectedFacilities: s(c.expected_facilities), expectedUsers: s(c.expected_users),
  });
  return { f, set: (k: keyof typeof f) => (v: string) => setF({ ...f, [k]: v }) };
}

function CompanyStep({ companyId, d, canWrite, onSaved }: StepProps & { onSaved: (m: string) => void }) {
  const { f, set } = useForm(d);
  const { busy, error, saved, run } = useAct();
  return (
    <Card title="Company" hint="The name and short code were set when your company was opened. Tell us what kind of company it is. The registration number and the Tax Identification Number are compulsory.">
      <form onSubmit={(e: FormEvent) => { e.preventDefault(); void run((t) => setupApi.save(t, companyId, { ...f }), () => onSaved("Saved.")); }} className="grid max-w-3xl grid-cols-1 gap-4 sm:grid-cols-2" noValidate>
        <TextField label="Company name" name="name" value={d.company.name} readOnly onChange={() => undefined} />
        <TextField label="Short code" name="abbr" value={d.company.abbreviation} readOnly onChange={() => undefined} />
        <Choice name="companyType" label="Company type" value={f.companyType} options={TYPE} disabled={!canWrite} onChange={set("companyType")} />
        <TextField label="Company registration number (RC)" name="registrationNumber" hint="Compulsory. As on your CAC certificate." value={f.registrationNumber} disabled={!canWrite} onChange={(e) => set("registrationNumber")(e.target.value)} />
        <TextField label="Tax Identification Number (TIN)" name="taxId" hint="Compulsory. As issued by the tax authority." value={f.taxId} disabled={!canWrite} onChange={(e) => set("taxId")(e.target.value)} />
        <div className="sm:col-span-2 space-y-3">
          {error && <Alert>{error}</Alert>}
          {saved && <Alert tone="success">Saved.</Alert>}
          <div className="max-w-48"><Button type="submit" variant="ghg" loading={busy} loadingLabel="Saving" disabled={!canWrite || !f.registrationNumber.trim() || !f.taxId.trim()}>Save</Button></div>
        </div>
      </form>
    </Card>
  );
}

function ReportingStep({ companyId, d, canWrite, onSaved }: StepProps & { onSaved: (m: string) => void }) {
  const { f, set } = useForm(d);
  const { busy, error, saved, run } = useAct();
  return (
    <Card title="Reporting setup" hint="How you report today and what method you use. This shows how far you are from the required standard, which is Tier 2 or higher from Q3 2026.">
      <form onSubmit={(e: FormEvent) => { e.preventDefault(); void run((t) => setupApi.save(t, companyId, { ...f }), () => onSaved("Saved.")); }} className="grid max-w-3xl grid-cols-1 gap-4 sm:grid-cols-2" noValidate>
        <Choice name="boundary" label="Reporting boundary" value={f.reportingBoundary} options={BOUNDARY} disabled={!canWrite} onChange={set("reportingBoundary")} />
        <Choice name="method" label="Current method" value={f.currentMethod} options={METHOD} disabled={!canWrite} onChange={set("currentMethod")} />
        <Choice name="today" label="Who reports today" value={f.reportsToday} options={TODAY} disabled={!canWrite} onChange={set("reportsToday")} />
        <Choice name="need" label="Main need" value={f.mainNeed} options={NEED} disabled={!canWrite} onChange={set("mainNeed")} />
        <TextField label="Number of facilities you expect" name="expFac" inputMode="numeric" optional value={f.expectedFacilities} disabled={!canWrite} onChange={(e) => set("expectedFacilities")(e.target.value)} />
        <TextField label="Number of users you expect" name="expUsers" inputMode="numeric" optional value={f.expectedUsers} disabled={!canWrite} onChange={(e) => set("expectedUsers")(e.target.value)} />
        <div className="sm:col-span-2 space-y-3">
          {error && <Alert>{error}</Alert>}
          {saved && <Alert tone="success">Saved.</Alert>}
          <div className="max-w-48"><Button type="submit" variant="ghg" loading={busy} loadingLabel="Saving" disabled={!canWrite}>Save</Button></div>
        </div>
      </form>
    </Card>
  );
}

function LicencesStep({ companyId, d, canWrite, onChanged }: StepProps & { onChanged: (m: string) => void }) {
  const [kind, setKind] = useState("OML");
  const [number, setNumber] = useState("");
  const [interest, setInterest] = useState("operator");
  const { busy, error, run } = useAct();
  return (
    <>
      <Card title="Your licences or leases" hint="The licences you hold. The concession on each facility comes from these.">
        <form onSubmit={(e: FormEvent) => { e.preventDefault(); void run((t) => setupApi.addLicence(t, companyId, { kind, number: number.trim(), interest }), () => { setNumber(""); onChanged("Licence added."); }); }} className="mb-4 grid max-w-3xl grid-cols-1 gap-4 sm:grid-cols-3" noValidate>
          <SelectField label="Type" name="licKind" value={kind} disabled={!canWrite} onChange={(e) => setKind(e.target.value)}>
            <option value="OML">OML</option>
            <option value="OPL">OPL</option>
            <option value="PPL">PPL</option>
          </SelectField>
          <TextField label="Number" name="licNumber" value={number} disabled={!canWrite} onChange={(e) => setNumber(e.target.value)} />
          <SelectField label="Your interest" name="licInterest" value={interest} disabled={!canWrite} onChange={(e) => setInterest(e.target.value)}>
            <option value="operator">Operator</option>
            <option value="partner">Partner</option>
            <option value="other">Other</option>
          </SelectField>
          <div className="sm:col-span-3 space-y-3">
            {error && <Alert>{error}</Alert>}
            <div className="max-w-48"><Button type="submit" variant="ghg" loading={busy} loadingLabel="Adding" disabled={!canWrite || !number.trim()}>Add licence</Button></div>
          </div>
        </form>
        {d.licences.length === 0 ? <p className="text-base text-gray-700">No licence added yet.</p> : (
          <ul className="divide-y divide-gray-200">
            {d.licences.map((l) => (
              <li key={l.id} className="flex items-center justify-between gap-3 py-2">
                <span className="text-base text-gray-900">{l.kind} {l.number}, {l.interest}</span>
                {canWrite && <button type="button" onClick={() => void run((t) => setupApi.removeLicence(t, companyId, l.id), () => onChanged("Licence removed."))} className="min-h-11 text-sm underline underline-offset-2">Remove {l.kind} {l.number}</button>}
              </li>
            ))}
          </ul>
        )}
      </Card>
      <FacilitiesCard companyId={companyId} d={d} canWrite={canWrite} onChanged={onChanged} />
      <FacilitiesExcel companyId={companyId} canWrite={canWrite} limit={d.plan.facilityLimit} used={d.plan.used.facilities} onSaved={onChanged} />
    </>
  );
}

/** Add many facilities at once from our Excel layout. Checked row by row first, and nothing is saved while any row has an error. */
function FacilitiesExcel({ companyId, canWrite, limit, used, onSaved }: { companyId: string; canWrite: boolean; limit: number | null; used: number; onSaved: (m: string) => void }) {
  const inputId = useId();
  const [file, setFile] = useState<File | null>(null);
  const [fileKey, setFileKey] = useState(0);
  const [report, setReport] = useState<FacilityImportReport | null>(null);
  const [error, setError] = useState("");
  const [issues, setIssues] = useState<string[]>([]);
  const [busy, setBusy] = useState<"check" | "save" | null>(null);

  async function go(commit: boolean) {
    const token = getToken();
    if (!token || !file) return;
    setBusy(commit ? "save" : "check");
    setError("");
    setIssues([]);
    try {
      const r = await setupApi.importFacilities(token, companyId, file, commit);
      setReport(r);
      if (commit && r.saved) {
        setFile(null);
        setFileKey((k) => k + 1);
        onSaved(`${r.created} ${r.created === 1 ? "facility" : "facilities"} added.`);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
      if (e instanceof GhgFailure) setIssues(e.issues.map((i) => i.message));
      if (!commit) setReport(null);
    } finally {
      setBusy(null);
    }
  }

  return (
    <Card title="Your facilities from Excel" hint={`One row per facility. Download the template, which already lists your facilities, add rows, then upload it. ${limit === null ? "Your plan has no facility limit." : `Your plan allows ${limit} ${limit === 1 ? "facility" : "facilities"} and you have ${used}.`} You can also add them one at a time under Facilities.`}>
      <div className="mb-4 max-w-64"><FileButton path={`/companies/${companyId}/facilities-excel`} label="Download the template" /></div>
      <label htmlFor={inputId} className="mb-1 block text-base font-semibold text-gray-900">Filled template</label>
      <input key={fileKey} id={inputId} type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" disabled={!canWrite} onChange={(e) => { setFile(e.target.files?.[0] ?? null); setReport(null); setError(""); setIssues([]); }} className="block min-h-11 w-full max-w-xl rounded-lg border border-gray-500 bg-white px-3 py-2 text-base text-gray-900 file:mr-4 file:rounded-lg file:border-0 file:bg-gray-100 file:px-4 file:py-2 file:text-base file:font-semibold file:text-gray-900" />
      <div className="mt-4 max-w-64"><Button variant="ghg" onClick={() => void go(false)} loading={busy === "check"} loadingLabel="Checking" disabled={!file || !canWrite}>Check the file</Button></div>
      {error && (
        <div className="mt-4 space-y-2">
          <Alert>{error}</Alert>
          {issues.length > 0 && <ul className="space-y-1 rounded-lg bg-red-50 px-4 py-3 text-base text-red-900">{issues.slice(0, 20).map((m, i) => <li key={i}>{m}</li>)}</ul>}
        </div>
      )}
      {report && (
        <div className="mt-6">
          {report.saved ? <Alert tone="success">{report.created} {report.created === 1 ? "facility" : "facilities"} added.</Alert> : <p className="mb-3 text-base text-gray-900">{report.rows.length} rows read: {report.created} new, {report.existing} already set up, {report.errors} with errors.</p>}
          <ul className="divide-y divide-gray-200">
            {report.rows.map((r) => (
              <li key={r.row} className="py-3">
                <p className="text-base text-gray-900">Row {r.row}: {r.name ?? "No name"}. <span className={r.action === "error" ? "font-semibold text-red-900" : "font-semibold text-ghg-800"}>{r.action === "create" ? "New" : r.action === "exists" ? "Already set up" : "Has an error"}</span></p>
                {r.issues.map((i, n) => <p key={n} className="text-sm text-red-900">Fix: {i.message}</p>)}
              </li>
            ))}
          </ul>
          {!report.saved && (
            <div className="mt-4 max-w-sm space-y-2">
              <Button variant="ghg" onClick={() => void go(true)} loading={busy === "save"} loadingLabel="Saving" disabled={report.errors > 0 || report.created === 0}>Add {report.created} {report.created === 1 ? "facility" : "facilities"}</Button>
              {report.errors > 0 && <p className="text-sm text-gray-700">Nothing is added until every error is fixed in the Excel. Then check the file again.</p>}
            </div>
          )}
        </div>
      )}
    </Card>
  );
}

const PLAN_CARDS: { key: PlanKey; blurb: string; price: string; points: string[] }[] = [
  { key: "explore", blurb: "Try the platform on one facility.", price: "Free", points: ["1 facility, 1 user", "Template guide and field list", "Data entry for Appendix A and C", "Basic checks (totals, required fields)", "Basic completeness dashboard", "Not included: filing-ready export, draft report, sign-off"] },
  { key: "operator", blurb: "Everything to prepare a quarterly filing.", price: "Priced per asset, billed annually", points: ["Annual subscription priced per asset, set by the administrator, with unlimited users", "Full NUPRC inventory forms and Excel import", "Full checks, each tied to a template clause", "Filing-ready Excel export (Appendix C)", "Draft report, nine sections, gaps marked", "Roles, sign-off and audit trail", "Evidence tags and file storage", "Full dashboard, email support"] },
  { key: "enterprise", blurb: "For groups with many assets.", price: "Priced by agreement, billed annually", points: ["Everything in Operator", "Unlimited facilities and users", "Portfolio view across all assets", "Custom roles and approval steps", "Locked copies of every submitted version", "Guided onboarding and data load", "New NUPRC templates added as released"] },
  { key: "consultant", blurb: "For consultants who prepare reports for several operators. Each client's data stays separate.", price: "$3,000 a year plus $600 per client company", points: ["Every client company is its own record", "Full Operator features for each client"] },
];

function PlanStep({ companyId, d, canWrite, onChanged }: StepProps & { onChanged: (m: string) => void }) {
  const { busy, error, run } = useAct();
  const p = d.plan;
  return (
    <>
      <Card title="Your plan" hint="Plans decide how many facilities and users you can have and whether the filing-ready outputs are open. The safety checks are the same on every plan.">
        <p className="mb-1 text-base text-gray-900">You are on the <strong>{p.label}</strong> plan. {p.facilityLimit === null ? `${p.used.facilities} facilities.` : `${p.used.facilities} of ${p.facilityLimit} facilities.`} {p.userLimit === null ? `${p.used.users} people.` : `${p.used.users} of ${p.userLimit} people (including open invitations).`}</p>
        {d.company.requested_plan && <p className="text-base text-gray-700">You asked for the {PLAN_LABELS[d.company.requested_plan]} plan. The administrator will confirm it once the terms are agreed.</p>}
        <p className="mt-2 text-sm text-gray-700">Prices are suggested launch prices to be confirmed. Annual billing, invoiced in naira. No payment is taken in this tool.</p>
      </Card>
      {d.subscription && (
        <Card title="Your annual subscription">
          <p className="text-base text-gray-900">{d.subscription.assets} {d.subscription.assets === 1 ? "asset" : "assets"} at {d.subscription.price_per_asset.toLocaleString("en-GB")} {d.subscription.currency} each is {d.subscription.annual_total.toLocaleString("en-GB")} {d.subscription.currency} a year.</p>
          <p className="text-base text-gray-700">From {d.subscription.starts_on} to {d.subscription.ends_on}, {d.subscription.days_left >= 0 ? `${d.subscription.days_left} days left` : "ended"}. A year of figures stays together, so you can compare periods over time.</p>
        </Card>
      )}
      {error && <div className="mb-4"><Alert>{error}</Alert></div>}
      <div className="mb-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        {PLAN_CARDS.map((c) => (
          <section key={c.key} aria-label={PLAN_LABELS[c.key]} className={`rounded-lg bg-white p-5 ${c.key === p.key ? "outline-2 outline-primary-700" : ""}`}>
            <h2 className="text-lg font-semibold text-gray-900">{PLAN_LABELS[c.key]}{c.key === p.key ? " (your plan)" : ""}</h2>
            <p className="text-base text-gray-700">{c.blurb}</p>
            <p className="mt-2 text-xl font-semibold text-gray-900">{c.price}</p>
            <ul className="mt-3 list-disc space-y-1 pl-5 text-base text-gray-900">{c.points.map((x) => <li key={x}>{x}</li>)}</ul>
            {c.key !== p.key && canWrite && <div className="mt-4 max-w-56"><Button variant="secondary" loading={busy} loadingLabel="Sending" onClick={() => void run((t) => setupApi.requestPlan(t, companyId, c.key), () => onChanged("Your request was sent to the administrator."))}>Ask for {PLAN_LABELS[c.key]}</Button></div>}
          </section>
        ))}
      </div>
      <TeamCard companyId={companyId} />
      {p.key === "consultant" && canWrite && (
        <div className="mb-6 rounded-lg bg-white p-5"><RequestCompany client /></div>
      )}
      <p className="text-sm text-gray-700">All paid plans: annual invoice and purchase order accepted. The platform prepares your filing. Your responsible officer reviews and signs it.</p>
    </>
  );
}


const FACILITY_TYPES = ["FPSO", "CPF", "Flowstation", "Wellpad", "Platform"];

/** Your facilities, one row each, with a short form to add more. This sets up the Appendix A and C records. */
function FacilitiesCard({ companyId, d, canWrite, onChanged }: StepProps & { onChanged: (m: string) => void }) {
  const load = useCallback((t: string) => ghg.facilities(t, companyId), [companyId]);
  const [res, reload] = useResource(load);
  const first = d.licences[0];
  const [f, setF] = useState({ name: "", facilityType: "FPSO", fieldName: "", concessionReference: first ? `${first.kind} ${first.number}` : "", terrain: "Offshore", latitude: "", longitude: "" });
  const { busy, error, run } = useAct();
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const ready = f.name.trim() && f.fieldName.trim() && f.concessionReference.trim();
  return (
    <Card title="Your facilities" hint="One row per facility. You can add more later. This sets up your Appendix A and C records.">
      <Loaded resource={res} reload={reload} empty={(rows) => (rows.length === 0 ? "No facility added yet." : null)}>
        {(rows) => (
          <div className="mb-6 overflow-x-auto">
            <table className="w-full min-w-xl text-left text-base">
              <caption className="sr-only">Your facilities</caption>
              <thead>
                <tr className="border-b border-gray-200 text-sm text-gray-700">
                  <th scope="col" className="py-2 pr-4 font-normal">Facility name</th>
                  <th scope="col" className="py-2 pr-4 font-normal">Type</th>
                  <th scope="col" className="py-2 pr-4 font-normal">Field</th>
                  <th scope="col" className="py-2 pr-4 font-normal">Onshore or offshore</th>
                  <th scope="col" className="py-2 font-normal">Coordinates</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className="py-2 pr-4 text-gray-900">{r.name}</td>
                    <td className="py-2 pr-4 text-gray-900">{r.facility_type}</td>
                    <td className="py-2 pr-4 text-gray-900">{r.field_name}</td>
                    <td className="py-2 pr-4 text-gray-900">{r.terrain}</td>
                    <td className="py-2 text-gray-900">{r.latitude !== null && r.longitude !== null ? `${r.latitude}, ${r.longitude}` : "Not entered"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Loaded>
      <form
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          void run(
            (t) => ghg.addFacility(t, companyId, { ...f }),
            () => {
              setF({ ...f, name: "", latitude: "", longitude: "" });
              reload();
              onChanged("Facility added.");
            }
          );
        }}
        className="grid max-w-3xl grid-cols-1 gap-4 sm:grid-cols-2"
        noValidate
      >
        <TextField label="Facility name" name="facName" value={f.name} disabled={!canWrite} onChange={set("name")} />
        <SelectField label="Type" name="facType" value={f.facilityType} disabled={!canWrite} onChange={set("facilityType")}>
          {FACILITY_TYPES.map((x) => <option key={x} value={x}>{x}</option>)}
        </SelectField>
        <TextField label="Field name" name="facField" value={f.fieldName} disabled={!canWrite} onChange={set("fieldName")} />
        <TextField label="Concession, for example OML 123" name="facConcession" value={f.concessionReference} disabled={!canWrite} onChange={set("concessionReference")} />
        <SelectField label="Onshore or offshore" name="facTerrain" value={f.terrain} disabled={!canWrite} onChange={set("terrain")}>
          <option value="Offshore">Offshore</option>
          <option value="Onshore">Onshore</option>
          <option value="Other">Other</option>
        </SelectField>
        <div className="grid grid-cols-2 gap-4">
          <TextField label="Latitude" name="facLat" inputMode="decimal" optional value={f.latitude} disabled={!canWrite} onChange={set("latitude")} />
          <TextField label="Longitude" name="facLon" inputMode="decimal" optional value={f.longitude} disabled={!canWrite} onChange={set("longitude")} />
        </div>
        <div className="sm:col-span-2 space-y-3">
          {error && <Alert>{error}</Alert>}
          <div className="max-w-48"><Button type="submit" variant="ghg" loading={busy} loadingLabel="Adding" disabled={!canWrite || !ready}>Add facility</Button></div>
        </div>
      </form>
    </Card>
  );
}
