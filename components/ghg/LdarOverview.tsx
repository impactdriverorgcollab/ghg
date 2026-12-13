"use client";

import { useCallback, useId, useState, type FormEvent } from "react";
import { Loaded, useResource } from "@/components/dashboard/resource";
import { Alert, Button, SelectField, TextAreaField, TextField } from "@/components/ui/form";
import { ldarApi, type LdarFile, type LdarOverview } from "@/lib/ghg";
import { getToken } from "@/lib/session";
import { CompanyGate } from "./CompanyGate";
import { useGhg } from "./GhgContext";
import { optsFrom } from "./LdarForm";
import { Card, FileButton, PageTitle, ReadOnlyNotice, Tile } from "./ui";

export function YearPicker({ year, onChange }: { year: number; onChange: (y: number) => void }) {
  return (
    <div className="mb-6 max-w-40">
      <SelectField label="Reporting year" name="ldarYear" value={String(year)} onChange={(e) => onChange(Number(e.target.value))}>
        {Array.from({ length: 9 }, (_, i) => 2022 + i).map((y) => <option key={y} value={y}>{y}</option>)}
      </SelectField>
    </div>
  );
}

const pct = (v: number | null) => (v === null ? "No leaks yet" : `${v}%`);

/** The annual LDAR report at a glance: figures, what to look at, actions, files, and the two outputs. */
export function Ldar() {
  return <CompanyGate>{(companyId) => <Inner companyId={companyId} />}</CompanyGate>;
}

function Inner({ companyId }: { companyId: string }) {
  const { canWrite, company, state } = useGhg();
  const [year, setYear] = useState(new Date().getFullYear());
  const load = useCallback((t: string) => ldarApi.overview(t, companyId, year), [companyId, year]);
  const [res, reload] = useResource(load);
  const isApprover = state.kind === "ready" && (state.access.isAdmin || state.access.roles.some((r) => r.companyId === companyId && r.role === "approver"));
  return (
    <div>
      <PageTitle eyebrow={company?.name} title="Leak detection and repair">The annual report NUPRC asks for in the first quarter of the next year: surveys, every leak from detection to closure, delayed repairs, flares and equipment. It is followed from NUPRC&apos;s guidance template and its Excel workbook.</PageTitle>
      {!canWrite && <ReadOnlyNotice />}
      <YearPicker year={year} onChange={setYear} />
      <Loaded resource={res} reload={reload}>
        {(o) => (
          <>
            <Figures o={o} />
            <Findings o={o} />
            <Actions companyId={companyId} year={year} canWrite={canWrite} locked={o.report.status === "certified"} />
            <Files companyId={companyId} year={year} canWrite={canWrite} locked={o.report.status === "certified"} />
            <Report companyId={companyId} year={year} o={o} isApprover={isApprover} onChanged={reload} />
          </>
        )}
      </Loaded>
    </div>
  );
}

function Figures({ o }: { o: LdarOverview }) {
  const t = o.totals;
  const k = o.kpis;
  return (
    <>
      <div className="mb-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Tile label="Facilities inspected" value={`${t.facilitiesInspected} of ${t.facilitiesOperated}`} />
        <Tile label="Surveys" value={t.surveys} />
        <Tile label="Leaks found" value={t.leaks} note={`${t.repaired} repaired, ${t.recurring} recurring`} />
        <Tile label="On the delayed repair list" value={t.onDelayedRepairList} note={t.overdueDor ? `${t.overdueDor} overdue` : "None overdue"} />
      </div>
      <Card title="Performance, as on NUPRC's dashboard" hint="Worked out from the leaks recorded. With no leaks there is nothing to measure, so the figure is left empty.">
        <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3 lg:grid-cols-5">
          {[["Repair completion rate", k.repairCompletionRate], ["Closure rate", k.closureRate], ["Recurring leak rate", k.recurringLeakRate], ["Same-day repair rate", k.sameDayRepairRate], ["Open delayed repair rate", k.openDorRate]].map(([label, v]) => (
            <div key={String(label)}><dt className="text-sm text-gray-700">{label}</dt><dd className="text-xl font-semibold tabular-nums text-gray-900">{pct(v as number | null)}</dd></div>
          ))}
        </dl>
        {t.flareNotation.length > 0 && <p className="mt-4 text-base text-gray-900">Flare notation: {t.flareNotation.map((f) => `${f.facility}, ${f.status}`).join("; ")}.</p>}
      </Card>
    </>
  );
}

function Findings({ o }: { o: LdarOverview }) {
  return (
    <Card title="Points to look at before certifying" hint="These are warnings, not blocks. A responsible official reads them before signing. Each one names the clause behind it.">
      {o.findings.length === 0 ? <p className="text-base text-gray-700">Nothing to flag.</p> : (
        <ul className="divide-y divide-gray-200">
          {o.findings.map((f, i) => <li key={i} className="py-2"><p className="text-base text-gray-900">{f.message}</p><p className="text-sm text-gray-700">{f.clause}</p></li>)}
        </ul>
      )}
    </Card>
  );
}

function Actions({ companyId, year, canWrite, locked }: { companyId: string; year: number; canWrite: boolean; locked: boolean }) {
  const load = useCallback((t: string) => ldarApi.actions(t, companyId, year), [companyId, year]);
  const [res, reload] = useResource(load);
  const [f, setF] = useState({ description: "", responsible: "", targetDate: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function run(fn: (t: string) => Promise<unknown>, after?: () => void) {
    const token = getToken();
    if (!token || busy) return;
    setBusy(true);
    setError("");
    try {
      await fn(token);
      after?.();
      reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Card title="Corrective actions and outstanding matters" hint="Each action has someone responsible and a target date, as the guidance asks.">
      {canWrite && !locked && (
        <form onSubmit={(e: FormEvent) => { e.preventDefault(); void run((t) => ldarApi.saveAction(t, companyId, year, f), () => setF({ description: "", responsible: "", targetDate: "" })); }} className="mb-4 grid max-w-3xl grid-cols-1 gap-4 sm:grid-cols-3" noValidate>
          <div className="sm:col-span-3"><TextField label="Action" name="actionDescription" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></div>
          <TextField label="Responsible person or function" name="actionResponsible" optional value={f.responsible} onChange={(e) => setF({ ...f, responsible: e.target.value })} />
          <TextField label="Target date" name="actionTarget" type="date" optional value={f.targetDate} onChange={(e) => setF({ ...f, targetDate: e.target.value })} />
          <div className="sm:col-span-3 max-w-48"><Button type="submit" variant="ghg" loading={busy} loadingLabel="Adding" disabled={!f.description.trim()}>Add action</Button></div>
        </form>
      )}
      {error && <div className="mb-3"><Alert>{error}</Alert></div>}
      <Loaded resource={res} reload={reload} empty={(d) => (d.length === 0 ? "No action recorded." : null)}>
        {(rows) => (
          <ul className="divide-y divide-gray-200">
            {rows.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                <p className="min-w-0 break-words text-base text-gray-900">{a.description}. {a.responsible ?? "No one named"}. {a.target_date ? `Target ${a.target_date}.` : "No target date."} <span className="font-semibold">{a.status === "done" ? `Done ${a.done_on ?? ""}` : "Open"}</span></p>
                {canWrite && !locked && (
                  <span className="flex gap-4">
                    {a.status === "open" && <button type="button" disabled={busy} onClick={() => void run((t) => ldarApi.saveAction(t, companyId, year, { description: a.description, responsible: a.responsible, targetDate: a.target_date, status: "done" }, a.id))} className="min-h-11 text-sm underline underline-offset-2">Mark done</button>}
                    <button type="button" disabled={busy} onClick={() => void run((t) => ldarApi.removeAction(t, companyId, year, a.id))} className="min-h-11 text-sm underline underline-offset-2">Remove</button>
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

/** Company-level attachments: the LDAR plan, coverage evidence, calibration and competency records, third-party reports. */
function Files({ companyId, year, canWrite, locked }: { companyId: string; year: number; canWrite: boolean; locked: boolean }) {
  const formsLoad = useCallback((t: string) => ldarApi.forms(t), []);
  const [forms] = useResource(formsLoad);
  const load = useCallback((t: string) => ldarApi.files(t, companyId, year), [companyId, year]);
  const [res, reload] = useResource(load);
  const inputId = useId();
  const [file, setFile] = useState<File | null>(null);
  const [kind, setKind] = useState("ldar_plan");
  const [key, setKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function run(fn: (t: string) => Promise<unknown>) {
    const token = getToken();
    if (!token || busy) return;
    setBusy(true);
    setError("");
    try {
      await fn(token);
      setFile(null);
      setKey((n) => n + 1);
      reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }
  const kinds = forms.kind === "ok" ? forms.data.lists.fileKind : {};
  return (
    <Card title="Supporting files" hint="Plan, coverage evidence, raw survey records, calibration and competency records, work orders, re-survey evidence, delay justifications and third-party reports. Photos and videos of a leak are attached to that leak on the Surveys and leaks screen.">
      {canWrite && !locked && (
        <div className="mb-4 max-w-xl space-y-3">
          <SelectField label="What kind of file" name="ldarFileKind" value={kind} onChange={(e) => setKind(e.target.value)}>
            {optsFrom(kinds).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </SelectField>
          <label htmlFor={inputId} className="mb-1 block text-base font-semibold text-gray-900">File</label>
          <input key={key} id={inputId} type="file" accept=".pdf,.png,.jpg,.jpeg,.xlsx,.docx,.csv,.txt" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="block min-h-11 w-full rounded-lg border border-gray-500 bg-white px-3 py-2 text-base text-gray-900 file:mr-4 file:rounded-lg file:border-0 file:bg-gray-100 file:px-4 file:py-2 file:font-semibold file:text-gray-900" />
          <div className="max-w-48"><Button variant="ghg" loading={busy} loadingLabel="Attaching" disabled={!file} onClick={() => file && void run((t) => ldarApi.addFile(t, { companyId, year }, file, kind, ""))}>Attach file</Button></div>
        </div>
      )}
      {error && <div className="mb-3"><Alert>{error}</Alert></div>}
      <Loaded resource={res} reload={reload} empty={(d) => (d.length === 0 ? "No file attached." : null)}>
        {(rows: LdarFile[]) => (
          <ul className="divide-y divide-gray-200">
            {rows.map((f) => (
              <li key={f.id} className="flex flex-wrap items-center justify-between gap-3 py-2">
                <p className="min-w-0 break-words text-base text-gray-900">{f.file_name} <span className="text-sm text-gray-700">{kinds[f.kind] ?? f.kind}. {f.scan_status === "clean" ? "Virus checked" : "Not virus checked"}.</span></p>
                <span className="flex items-center gap-3">
                  <FileButton path={`/ldar-files/${f.id}`} label="Download" />
                  {canWrite && !locked && <button type="button" disabled={busy} onClick={() => void run((t) => ldarApi.removeFile(t, f.id))} className="min-h-11 text-sm underline underline-offset-2">Remove {f.file_name}</button>}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Loaded>
    </Card>
  );
}

function Report({ companyId, year, o, isApprover, onChanged }: { companyId: string; year: number; o: LdarOverview; isApprover: boolean; onChanged: () => void }) {
  const [name, setName] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const certified = o.report.status === "certified";
  async function run(fn: (t: string) => Promise<unknown>) {
    const token = getToken();
    if (!token || busy) return;
    setBusy(true);
    setError("");
    try {
      await fn(token);
      setName("");
      setReason("");
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Card title="The report" hint="NUPRC asks for a signed PDF narrative and its own Excel workbook, with the supporting files. The platform prepares them. The company sends them.">
      <div className="mb-4 flex flex-wrap gap-3">
        <div className="w-64"><FileButton path={`/companies/${companyId}/ldar/${year}/excel`} label="Download NUPRC workbook (Excel)" /></div>
        <div className="w-64"><FileButton path={`/companies/${companyId}/ldar/${year}/report`} label="Download report (PDF)" /></div>
        <div className="w-64"><FileButton path={`/companies/${companyId}/ldar/${year}/report-word`} label="Download report (Word)" /></div>
      </div>
      {error && <div className="mb-3"><Alert>{error}</Alert></div>}
      {certified ? (
        <div className="space-y-3">
          <Alert tone="success">Certified by {o.report.certified_name} on {o.report.certified_at?.slice(0, 10)}. The records for {year} are sealed (fingerprint {o.report.fingerprint?.slice(0, 16)}) and the downloads come from the sealed copy.</Alert>
          {isApprover && (
            <div className="max-w-xl space-y-3">
              <TextAreaField label="Why is the report being reopened?" name="ldarReopenReason" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} />
              <div className="max-w-48"><Button variant="secondary" loading={busy} loadingLabel="Reopening" disabled={!reason.trim()} onClick={() => void run((t) => ldarApi.reopen(t, companyId, year, reason))}>Reopen the report</Button></div>
            </div>
          )}
        </div>
      ) : isApprover ? (
        <div className="max-w-xl space-y-3">
          <p className="text-base text-gray-700">Certification is the statement of the truth, accuracy and veracity of the report, signed by a responsible official. Type your full name to certify. This seals the records for {year}.</p>
          <TextField label="Your full name" name="ldarCertifyName" value={name} onChange={(e) => setName(e.target.value)} />
          <div className="max-w-48"><Button variant="dark" loading={busy} loadingLabel="Certifying" disabled={name.trim().split(/\s+/).length < 2} onClick={() => void run((t) => ldarApi.certify(t, companyId, year, name))}>Certify the report</Button></div>
        </div>
      ) : (
        <p className="text-base text-gray-700">A responsible official with the approver role certifies the report.</p>
      )}
    </Card>
  );
}
