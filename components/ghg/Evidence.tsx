"use client";

import { useCallback, useId, useState, type FormEvent } from "react";
import { Loaded, useResource } from "@/components/dashboard/resource";
import { Alert, Button, SelectField, TextField } from "@/components/ui/form";
import { EVIDENCE_KINDS, ghg, MONTHS } from "@/lib/ghg";
import { getToken } from "@/lib/session";
import { CompanyGate } from "./CompanyGate";
import { useGhg } from "./GhgContext";
import { Card, defaultQuarter, FileButton, PageTitle, QuarterPicker, ReadOnlyNotice } from "./ui";

/** Files that back up a figure: meter readings, survey reports, calibration records. Attached to one monthly row. */
export function Evidence() {
  return <CompanyGate>{(companyId) => <Inner companyId={companyId} />}</CompanyGate>;
}

const size = (n: number | null) => (n === null ? "" : n > 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

function Inner({ companyId }: { companyId: string }) {
  const { company, canWrite } = useGhg();
  const [{ year, quarter }, setPeriod] = useState(defaultQuarter);
  const fileId = useId();
  const load = useCallback(async (t: string) => {
    const [facilities, rows, files] = await Promise.all([ghg.facilities(t, companyId), ghg.records(t, { year, quarter }), ghg.evidence(t, companyId, year, quarter)]);
    const mine = new Set(facilities.map((f) => f.id));
    const overview = await ghg.evidenceOverview(t, companyId, year, quarter);
    return { rows: rows.filter((r) => mine.has(r.facility_id)), files, overview };
  }, [companyId, year, quarter]);
  const [res, reload] = useResource(load);
  const [rowId, setRowId] = useState("");
  const [kind, setKind] = useState("metered_data");
  const [note, setNote] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [fileKey, setFileKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  async function submit(e: FormEvent, firstRow: string) {
    e.preventDefault();
    const token = getToken();
    const target = rowId || firstRow;
    if (!token || !file || !target || busy) return;
    setBusy(true);
    setError("");
    setDone("");
    try {
      await ghg.addEvidence(token, target, file, kind, note);
      setDone(`${file.name} attached.`);
      setFile(null);
      setNote("");
      setFileKey((k) => k + 1);
      reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    const token = getToken();
    if (!token) return;
    setError("");
    try {
      await ghg.removeEvidence(token, id);
      reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Try again.");
    }
  }

  return (
    <div>
      <PageTitle eyebrow={company?.name} title={`Q${quarter} ${year} evidence`}>
        Attach the proof behind a figure. PDF, image, Excel, Word, CSV or text files up to 10 MB. Files are locked together with the quarter.
      </PageTitle>
      <QuarterPicker year={year} quarter={quarter} onChange={(y, q) => setPeriod({ year: y, quarter: q })} />
      <ReadOnlyNotice />
      <Loaded resource={res} reload={reload}>
        {(d) => (
          <>
            <Card title="How well this quarter is backed up" hint="Counts only. Nothing here is a score.">
              <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                {[
                  ["Monthly rows", d.overview.rows],
                  ["With an evidence file", d.overview.withFile],
                  ["Say how obtained, no file", d.overview.tagButNoFile],
                  ["Neither", d.overview.nothing],
                ].map(([k, v]) => (
                  <div key={k as string}>
                    <dt className="text-sm text-gray-700">{k}</dt>
                    <dd className="text-3xl font-semibold tabular-nums text-gray-900">{v}</dd>
                  </div>
                ))}
              </dl>
            </Card>
            {canWrite && (
              <Card title="Attach a file">
                {d.rows.length === 0 ? (
                  <p className="text-base text-gray-700">Enter monthly emissions for this quarter first. Evidence is attached to a monthly row.</p>
                ) : (
                  <form onSubmit={(e) => submit(e, d.rows[0].id)} className="grid max-w-3xl grid-cols-1 gap-4 sm:grid-cols-2" noValidate>
                    <div className="sm:col-span-2">
                      <SelectField label="Which row is it for?" name="evRow" value={rowId || d.rows[0].id} onChange={(e) => setRowId(e.target.value)}>
                        {d.rows.map((r) => <option key={r.id} value={r.id}>{r.facility_name}, {MONTHS[r.month - 1]}, {r.emission_category} / {r.emission_source}</option>)}
                      </SelectField>
                    </div>
                    <SelectField label="What kind of evidence" name="evKind" value={kind} onChange={(e) => setKind(e.target.value)}>
                      {EVIDENCE_KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
                    </SelectField>
                    <TextField label="Note" name="evNote" optional value={note} onChange={(e) => setNote(e.target.value)} placeholder="For example meter FM-12" />
                    <div className="sm:col-span-2">
                      <label htmlFor={fileId} className="mb-1 block text-base font-semibold text-gray-900">File</label>
                      <input key={fileKey} id={fileId} type="file" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="block min-h-11 w-full rounded-lg border border-gray-500 bg-white px-3 py-2 text-base text-gray-900 file:mr-4 file:rounded-lg file:border-0 file:bg-gray-100 file:px-4 file:py-2 file:text-base file:font-semibold file:text-gray-900" />
                    </div>
                    <div className="sm:col-span-2 space-y-3">
                      {error && <Alert>{error}</Alert>}
                      {done && <Alert tone="success">{done}</Alert>}
                      <div className="max-w-48"><Button type="submit" variant="ghg" loading={busy} loadingLabel="Uploading" disabled={!file}>Attach file</Button></div>
                    </div>
                  </form>
                )}
              </Card>
            )}
            <Card title={`Files for this quarter (${d.files.length})`} hint={`${d.rows.length} monthly ${d.rows.length === 1 ? "row" : "rows"}, ${new Set(d.files.map((f) => f.emission_record_id)).size} with evidence attached.`}>
              {d.files.length === 0 ? (
                <p className="text-base text-gray-700">No files attached yet.</p>
              ) : (
                <ul className="divide-y divide-gray-200">
                  {d.files.map((f) => (
                    <li key={f.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                      <div className="min-w-0">
                        <p className="break-words text-base text-gray-900">{f.file_name} <span className="text-gray-600">{size(f.size_bytes)}</span> <span className={`ml-1 rounded-full px-2 py-0.5 text-sm ${f.scan_status === "clean" ? "bg-ghg-50 text-ghg-800" : "bg-amber-50 text-amber-900"}`}>{f.scan_status === "clean" ? "Virus checked" : "Not virus checked"}</span></p>
                        <p className="text-sm text-gray-700">{EVIDENCE_KINDS.find((k) => k.value === f.kind)?.label ?? f.kind} for {f.facility_name}, {MONTHS[f.month - 1]}, {f.emission_category} / {f.emission_source}{f.note ? `. ${f.note}` : ""}</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="w-32"><FileButton path={`/evidence/${f.id}`} label="Download" /></div>
                        {canWrite && <button type="button" onClick={() => remove(f.id)} className="min-h-11 text-sm underline underline-offset-2">Remove</button>}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </>
        )}
      </Loaded>
    </div>
  );
}
