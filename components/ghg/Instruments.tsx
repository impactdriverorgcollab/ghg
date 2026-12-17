"use client";

import { useCallback, useEffect, useId, useState } from "react";
import { Loaded, useResource } from "@/components/dashboard/resource";
import { Alert, Button, SelectField, TextField } from "@/components/ui/form";
import { ghg, instrumentApi, INSTRUMENT_KIND_LABELS, ldarApi, METER_UNIT_LABELS, MONTHS, type Facility, type InstrumentImportRow, type InstrumentKind, type InstrumentProfile, type IntakeReport, type LdarSurvey, type Source } from "@/lib/ghg";
import { getToken } from "@/lib/session";
import { CompanyGate } from "./CompanyGate";
import { useGhg } from "./GhgContext";
import { Card, PageTitle, ReadOnlyNotice } from "./ui";

const LEAK_COLUMNS: [string, string, boolean][] = [
  ["leakRef", "Column with the leak reference or tag", true],
  ["detectedAt", "Column with the date and time found", true],
  ["componentId", "Column with the component ID", false],
  ["componentType", "Column with the component type", false],
  ["processArea", "Column with the process area", false],
  ["serviceType", "Column with the service type", false],
  ["ppm", "Column with the reading in ppm", false],
];

/** Read a file from a meter or a survey instrument. The platform does not connect to the instrument: someone exports a file and uploads it here. */
export function Instruments() {
  return <CompanyGate>{(companyId) => <Inner companyId={companyId} />}</CompanyGate>;
}

function Inner({ companyId }: { companyId: string }) {
  const { company, canWrite } = useGhg();
  const load = useCallback(async (t: string) => {
    const [profiles, imports, facilities] = await Promise.all([instrumentApi.list(t, companyId), instrumentApi.imports(t, companyId), ghg.facilities(t, companyId)]);
    return { profiles, imports, facilities };
  }, [companyId]);
  const [res, reload] = useResource(load);
  // Keep the last data on screen while it reloads, so a result message does not vanish when a file is saved.
  type Data = { profiles: InstrumentProfile[]; imports: InstrumentImportRow[]; facilities: Facility[] };
  const [kept, setKept] = useState<{ key: string; data: Data } | null>(null);
  if (res.kind === "ok" && kept?.data !== res.data) setKept({ key: companyId, data: res.data });
  const view = res.kind === "ok" ? res.data : kept && kept.key === companyId ? kept.data : null;
  const show = (d: Data) => (
    <>
            <Card title="Your instruments">
              {d.profiles.length === 0 ? (
                <p className="text-base text-gray-700">No instrument is set up yet. Add the first one below.</p>
              ) : (
                <ul className="divide-y divide-gray-200">
                  {d.profiles.map((p) => <ProfileRow key={p.id} p={p} companyId={companyId} canWrite={canWrite} reload={reload} />)}
                </ul>
              )}
            </Card>
            {canWrite && <NewInstrument companyId={companyId} facilities={d.facilities} reload={reload} />}
            {canWrite && d.profiles.length > 0 && <ReadFile companyId={companyId} profiles={d.profiles} reload={reload} />}
            <Card title="Files already read">
              {d.imports.length === 0 ? (
                <p className="text-base text-gray-700">No file has been read yet.</p>
              ) : (
                <ul className="divide-y divide-gray-200">
                  {d.imports.map((i) => (
                    <li key={i.id} className="py-2 first:pt-0 last:pb-0">
                      <p className="break-words text-base text-gray-900">{i.file_name} <span className="text-gray-600">for {i.instrument}</span></p>
                      <p className="text-sm text-gray-700">Read {new Date(i.created_at).toLocaleDateString("en-GB")}. {i.rows_used} of {i.rows_read} rows used.</p>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
    </>
  );
  return (
    <div>
      <PageTitle eyebrow={company?.name} title="Instrument data">
        Bring in the readings from a gas meter or the log from a leak survey instrument. Export the file from the instrument or its logging system as CSV, tell the platform once which column is which, then upload each new file. Nothing is filled in or estimated. The platform does not connect to the instrument itself.
      </PageTitle>
      <ReadOnlyNotice />
      {view && res.kind !== "error" ? show(view) : <Loaded resource={res} reload={reload}>{show}</Loaded>}
    </div>
  );
}

function ProfileRow({ p, companyId, canWrite, reload }: { p: InstrumentProfile; companyId: string; canWrite: boolean; reload: () => void }) {
  const [error, setError] = useState("");
  async function remove() {
    const token = getToken();
    if (!token) return;
    setError("");
    try {
      await instrumentApi.remove(token, companyId, p.id);
      reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
    }
  }
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
      <div className="min-w-0">
        <p className="break-words text-base font-semibold text-gray-900">{p.name}</p>
        <p className="text-sm text-gray-700">
          {INSTRUMENT_KIND_LABELS[p.kind]}
          {p.kind !== "leak_survey" && `. ${p.facility_name}, ${p.source_category} / ${p.equipment_type}. ${p.mode === "volume" ? "Each reading is a volume" : "Readings are a running total"} in ${METER_UNIT_LABELS[p.unit ?? ""] ?? p.unit}.`}
          {p.last_import ? ` Last file ${new Date(p.last_import).toLocaleDateString("en-GB")}.` : " No file read yet."}
        </p>
        {error && <p role="alert" className="text-sm text-red-900">{error}</p>}
      </div>
      {canWrite && <button type="button" onClick={() => void remove()} className="min-h-11 text-sm underline underline-offset-2">Remove</button>}
    </li>
  );
}

function NewInstrument({ companyId, facilities, reload }: { companyId: string; facilities: Facility[]; reload: () => void }) {
  const [kind, setKind] = useState<InstrumentKind>("flare_meter");
  const [name, setName] = useState("");
  const [facilityId, setFacilityId] = useState("");
  const [sources, setSources] = useState<Source[]>([]);
  const [sourceId, setSourceId] = useState("");
  const [mode, setMode] = useState("volume");
  const [unit, setUnit] = useState("thousand_m3");
  const [dateFormat, setDateFormat] = useState("iso");
  const [cols, setCols] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const meter = kind !== "leak_survey";
  useEffect(() => {
    const token = getToken();
    if (!facilityId || !token) return;
    let off = false;
    ghg.sources(token, facilityId).then((s) => { if (!off) { setSources(s); setSourceId(s[0]?.id ?? ""); } }).catch(() => { if (!off) setSources([]); });
    return () => { off = true; };
  }, [facilityId]);
  async function save() {
    const token = getToken();
    if (!token || busy) return;
    setBusy(true);
    setError("");
    setDone("");
    try {
      const mapping = meter ? { timestamp: cols.timestamp ?? "", value: cols.value ?? "" } : Object.fromEntries(LEAK_COLUMNS.map(([k]) => [k, cols[k] ?? ""]).filter(([, v]) => v));
      await instrumentApi.save(token, companyId, { name, kind, dateFormat, mapping, ...(meter ? { facilityId, emissionSourceId: sourceId, mode, unit } : {}) });
      setDone(`${name} saved.`);
      setName("");
      setCols({});
      reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }
  const col = (k: string, label: string, optional = false) => <TextField key={k} label={label} name={`inst-col-${k}`} optional={optional} value={cols[k] ?? ""} onChange={(e) => setCols({ ...cols, [k]: e.target.value })} hint={optional ? undefined : "Type it exactly as it is written in the first row of the file."} />;
  return (
    <Card title="Add an instrument" hint="Done once for each instrument. Every later file from it is read the same way.">
      <div className="grid max-w-3xl grid-cols-1 gap-4 sm:grid-cols-2">
        <TextField label="Name" name="inst-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="For example Flare meter FM-12" />
        <SelectField label="What it records" name="inst-kind" value={kind} onChange={(e) => setKind(e.target.value as InstrumentKind)}>
          {(Object.keys(INSTRUMENT_KIND_LABELS) as InstrumentKind[]).map((k) => <option key={k} value={k}>{INSTRUMENT_KIND_LABELS[k]}</option>)}
        </SelectField>
        {meter && (
          <>
            <SelectField label="Facility" name="inst-facility" value={facilityId} onChange={(e) => setFacilityId(e.target.value)}>
              <option value="">Choose a facility</option>
              {facilities.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
            </SelectField>
            <SelectField label="Emission source it measures" name="inst-source" value={sourceId} onChange={(e) => setSourceId(e.target.value)}>
              {sources.length === 0 && <option value="">{facilityId ? "No source in the inventory for this facility" : "Choose a facility first"}</option>}
              {sources.map((s) => <option key={s.id} value={s.id}>{s.source_category} / {s.equipment_type}</option>)}
            </SelectField>
            <SelectField label="What one reading is" name="inst-mode" value={mode} onChange={(e) => setMode(e.target.value)}>
              <option value="volume">The volume for its interval</option>
              <option value="totalizer">A running total (counter). Rates per hour are not read yet</option>
            </SelectField>
            <SelectField label="Unit" name="inst-unit" value={unit} onChange={(e) => setUnit(e.target.value)}>
              {Object.entries(METER_UNIT_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </SelectField>
          </>
        )}
        <SelectField label="How dates are written" name="inst-date" value={dateFormat} onChange={(e) => setDateFormat(e.target.value)}>
          <option value="iso">Year-month-day, for example 2026-03-28 14:30</option>
          <option value="dmy">Day/month/year, for example 28/03/2026 14:30</option>
        </SelectField>
        {meter ? (<>{col("timestamp", "Column with the date and time")}{col("value", "Column with the reading")}</>) : LEAK_COLUMNS.map(([k, label, req]) => col(k, label, !req))}
        <div className="space-y-3 sm:col-span-2">
          {error && <Alert>{error}</Alert>}
          {done && <Alert tone="success">{done}</Alert>}
          <div className="max-w-56"><Button variant="ghg" loading={busy} loadingLabel="Saving" onClick={() => void save()}>Save instrument</Button></div>
        </div>
      </div>
    </Card>
  );
}

function ReadFile({ companyId, profiles, reload }: { companyId: string; profiles: InstrumentProfile[]; reload: () => void }) {
  const fileId = useId();
  const [pid, setPid] = useState(profiles[0]?.id ?? "");
  const profile = profiles.find((p) => p.id === pid) ?? profiles[0];
  const [file, setFile] = useState<File | null>(null);
  const [fileKey, setFileKey] = useState(0);
  const [year, setYear] = useState(new Date().getFullYear());
  const [surveys, setSurveys] = useState<LdarSurvey[]>([]);
  const [surveyId, setSurveyId] = useState("");
  const [partial, setPartial] = useState(false);
  const [report, setReport] = useState<IntakeReport | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const isLeak = profile?.kind === "leak_survey";
  useEffect(() => {
    const token = getToken();
    if (!isLeak || !token) return;
    let off = false;
    ldarApi.surveys(token, companyId, year).then((s) => { if (!off) { setSurveys(s); setSurveyId(s[0]?.id ?? ""); } }).catch(() => { if (!off) setSurveys([]); });
    return () => { off = true; };
  }, [isLeak, companyId, year]);
  async function run(commit: boolean) {
    const token = getToken();
    if (!token || !file || !profile || busy) return;
    setBusy(true);
    setError("");
    try {
      const r = await instrumentApi.upload(token, companyId, profile.id, file, { commit, acceptPartial: partial, surveyId: isLeak ? surveyId : undefined });
      setReport(r);
      if (commit) {
        setFile(null);
        setFileKey((k) => k + 1);
        reload();
      }
    } catch (e) {
      setReport(null);
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }
  const pct = (c: number) => `${Math.round(c * 100)}%`;
  return (
    <Card title="Read a file" hint="Check it first. Nothing is saved until you choose to save.">
      <div className="grid max-w-3xl grid-cols-1 gap-4 sm:grid-cols-2">
        <SelectField label="Instrument" name="read-instrument" value={profile?.id ?? ""} onChange={(e) => { setPid(e.target.value); setReport(null); }}>
          {profiles.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </SelectField>
        {isLeak && (
          <>
            <SelectField label="Survey year" name="read-year" value={String(year)} onChange={(e) => setYear(Number(e.target.value))}>
              {Array.from({ length: 9 }, (_, i) => 2022 + i).map((y) => <option key={y} value={y}>{y}</option>)}
            </SelectField>
            <div className="sm:col-span-2">
              <SelectField label="Add the leaks to this survey" name="read-survey" value={surveyId} onChange={(e) => setSurveyId(e.target.value)}>
                {surveys.length === 0 && <option value="">No survey recorded for this year</option>}
                {surveys.map((s) => <option key={s.id} value={s.id}>{s.facility_name}, {s.survey_start}</option>)}
              </SelectField>
            </div>
          </>
        )}
        <div className="sm:col-span-2">
          <label htmlFor={fileId} className="mb-1 block text-base font-semibold text-gray-900">CSV file</label>
          <input key={fileKey} id={fileId} type="file" accept=".csv,.txt" onChange={(e) => { setFile(e.target.files?.[0] ?? null); setReport(null); }} className="block min-h-11 w-full rounded-lg border border-gray-500 bg-white px-3 py-2 text-base text-gray-900 file:mr-4 file:rounded-lg file:border-0 file:bg-gray-100 file:px-4 file:py-2 file:text-base file:font-semibold file:text-gray-900" />
        </div>
        {!isLeak && (
          <label className="flex min-h-11 items-center gap-3 text-base text-gray-900 sm:col-span-2">
            <input type="checkbox" checked={partial} onChange={(e) => setPartial(e.target.checked)} className="size-5" />
            Also save months the readings only partly cover, as they are
          </label>
        )}
        <div className="flex flex-wrap gap-3 sm:col-span-2">
          <div className="w-44"><Button variant="secondary" loading={busy} loadingLabel="Checking" disabled={!file || (isLeak && !surveyId)} onClick={() => void run(false)}>Check the file</Button></div>
          <div className="w-44"><Button variant="ghg" disabled={!file || busy || !report || report.rowErrorCount > 0 || !!report.alreadyImported} onClick={() => void run(true)}>Save</Button></div>
        </div>
        {error && <div className="sm:col-span-2"><Alert>{error}</Alert></div>}
      </div>
      {report && (
        <div className="mt-5 space-y-3">
          {report.saved && <Alert tone="success">{report.kind === "leak_survey" ? `${report.savedCount} leaks added.` : `${report.savedCount} ${report.savedCount === 1 ? "month" : "months"} saved.`}</Alert>}
          {report.alreadyImported && <Alert>This exact file was already read on {new Date(report.alreadyImported).toLocaleDateString("en-GB")}. Reading it again would count it twice.</Alert>}
          <p className="text-base text-gray-900">{report.rowsRead} rows read, {report.rowsUsed} used.</p>
          {report.rowErrors.length > 0 && (
            <div>
              <p className="text-base font-semibold text-gray-900">Problems to fix in the file ({report.rowErrorCount})</p>
              <ul className="list-disc space-y-0.5 pl-5 text-sm text-gray-800">{report.rowErrors.map((r, i) => <li key={i}>{r.row > 0 ? `Row ${r.row}: ` : ""}{r.message}</li>)}</ul>
            </div>
          )}
          {report.months && (
            <div tabIndex={0} className="overflow-x-auto focus-visible:outline-2 focus-visible:outline-primary-700">
              <table className="w-full min-w-xl text-left text-base">
                <thead><tr>{["Month", "Total", "Days covered", "Will be"].map((h) => <th key={h} scope="col" className="px-3 py-2 text-sm font-semibold text-gray-700">{h}</th>)}</tr></thead>
                <tbody className="divide-y divide-gray-200">
                  {report.months.map((m) => (
                    <tr key={`${m.year}-${m.month}`}>
                      <td className="px-3 py-2 align-top text-gray-900">{MONTHS[m.month - 1]} {m.year}</td>
                      <td className="px-3 py-2 align-top tabular-nums text-gray-900">{m.total.toLocaleString("en-GB", { maximumFractionDigits: 3 })}</td>
                      <td className="px-3 py-2 align-top tabular-nums text-gray-900">{m.days} of {m.daysInMonth} ({pct(m.coverage)})</td>
                      <td className="px-3 py-2 align-top text-gray-900">
                        {m.action === "save" ? "Saved" : m.action === "partial" ? (partial ? "Saved as it is" : "Not saved") : "Blocked"}
                        {m.warnings.map((w, i) => <span key={i} className="mt-1 block text-sm text-gray-700">{w}</span>)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {report.leaks && (
            <ul className="divide-y divide-gray-200">
              {report.leaks.map((l) => (
                <li key={l.row} className="py-2 text-base text-gray-900">
                  {l.leakRef}: {l.action === "add" ? "will be added" : "left as it is"}{l.ppm !== null ? `, ${l.ppm.toLocaleString("en-GB")} ppm` : ""}{l.action === "add" ? `, size ${l.leakSize.replace("_", " ")}` : ""}.
                  {l.message && <span className="block text-sm text-gray-700">{l.message}</span>}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Card>
  );
}
