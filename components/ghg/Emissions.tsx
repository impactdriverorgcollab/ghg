"use client";

import { useCallback, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { Alert, Button, CheckboxField, SelectField, TextAreaField, TextField } from "@/components/ui/form";
import { fmt, GhgFailure, ghg, MONTHS, type EmissionInput, type EmissionRow, type Facility, type FormDefinition, type Issue } from "@/lib/ghg";
import { getToken } from "@/lib/session";
import { CompanyGate } from "./CompanyGate";
import { FacilityPicker } from "./FacilityPicker";
import { useGhg } from "./GhgContext";
import { Card, ChipChoice, Empty, errorFor, IssueList, PageTitle, ReadOnlyNotice } from "./ui";
import { Loaded, useResource } from "@/components/dashboard/resource";

const FIELD_KEYS = ["year", "month", "emissionCategory", "emissionSource", "activity", "subSegment", "frameworkAdopted", "co2", "ch4", "n2o", "total", "evidenceTag"];

/** Appendix C: the monthly emissions summary, one row per facility, month, category and source. */
export function Emissions() {
  return <CompanyGate>{(companyId) => <FacilityPicker companyId={companyId}>{(facility, picker) => <ForFacility facility={facility} picker={picker} />}</FacilityPicker>}</CompanyGate>;
}

function ForFacility({ facility, picker }: { facility: Facility; picker: ReactNode }) {
  const loadForm = useCallback((t: string) => ghg.form(t, "appendix-c"), []);
  const [form] = useResource(loadForm);
  const now = new Date();
  const [year, setYear] = useState(String(now.getFullYear()));
  const [month, setMonth] = useState(String(now.getMonth() + 1));
  const [edit, setEdit] = useState<EmissionRow | null>(null);

  const loadRows = useCallback((t: string) => ghg.records(t, { facilityId: facility.id, year: Number(year), month: Number(month) }), [facility.id, year, month]);
  const [rows, reloadRows] = useResource(loadRows);
  const def: FormDefinition | null = form.kind === "ok" ? form.data : null;
  const years = def?.lists.year ?? [];

  return (
    <div>
      <PageTitle eyebrow="Appendix C: emissions summary" title="Enter monthly emissions">One row for each source, in tonnes CO2e. The total is added up for you.</PageTitle>
      <ReadOnlyNotice />

      <Card title="1. Which facility and month?" hint="Company, concession and field fill in from the facility setup.">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2 lg:col-span-1">{picker}</div>
          <SelectField label="Year" name="year" value={year} onChange={(e) => { setYear(e.target.value); setEdit(null); }}>
            {years.length === 0 && <option value={year}>{year}</option>}
            {years.map((y) => (
              <option key={y.value} value={y.value}>{y.value}</option>
            ))}
          </SelectField>
          <SelectField label="Month" name="month" value={month} onChange={(e) => { setMonth(e.target.value); setEdit(null); }}>
            {MONTHS.map((m, i) => (
              <option key={m} value={i + 1}>{m}</option>
            ))}
          </SelectField>
        </div>
        <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
          {[
            ["Location (terrain)", facility.terrain],
            ["Concession", facility.concession],
            ["Field name", facility.field_name],
            ["Facility type", facility.facility_type],
          ].map(([k, v]) => (
            <div key={k} className="rounded-lg bg-canvas px-3 py-2">
              <dt className="text-gray-700">{k}</dt>
              <dd className="text-base text-gray-900">{v} <span className="text-gray-600">(filled in)</span></dd>
            </div>
          ))}
        </dl>
      </Card>

      {def ? (
        <EntryForm key={`${facility.id}-${year}-${month}-${edit?.id ?? "new"}`} facility={facility} year={year} month={month} def={def} edit={edit} onSaved={(close) => { reloadRows(); if (close) setEdit(null); }} onCancel={() => setEdit(null)} />
      ) : (
        <div className="h-40 animate-pulse rounded-lg bg-white motion-reduce:animate-none" role="status" aria-label="Loading the form" />
      )}

      <h2 className="mb-3 mt-8 text-lg font-semibold text-gray-900">
        Rows for {MONTHS[Number(month) - 1]} {year}
      </h2>
      <Loaded resource={rows} reload={reloadRows} empty={(d) => (d.length === 0 ? <Empty>No rows yet for this facility and month.</Empty> : null)}>
        {(list) => <RowTable rows={list} onEdit={(r) => { setEdit(r); window.scrollTo({ top: 0 }); }} onChanged={reloadRows} />}
      </Loaded>
    </div>
  );
}

function toInput(facilityId: string, year: string, month: string, e: EmissionRow | null): EmissionInput {
  return {
    facilityId,
    year,
    month,
    activity: e?.activity ?? "",
    subSegment: e?.sub_segment ?? "",
    frameworkAdopted: e?.framework_adopted ?? "",
    emissionCategory: e?.emission_category ?? "",
    emissionSource: e?.emission_source ?? "",
    co2: e?.co2?.toString() ?? "",
    ch4: e?.ch4?.toString() ?? "",
    n2o: e?.n2o?.toString() ?? "",
    total: e?.total_overridden ? (e.total?.toString() ?? "") : "",
    totalOverrideReason: e?.total_override_reason ?? "",
    comments: e?.comments ?? "",
    evidenceTag: e?.evidence_tag ?? "",
  };
}

const num = (s: string | undefined) => {
  const n = Number((s ?? "").replace(/,/g, ""));
  return (s ?? "").trim() !== "" && Number.isFinite(n) ? n : null;
};

function EntryForm({ facility, year, month, def, edit, onSaved, onCancel }: { facility: Facility; year: string; month: string; def: FormDefinition; edit: EmissionRow | null; onSaved: (closed: boolean) => void; onCancel: () => void }) {
  const { canWrite } = useGhg();
  const [v, setV] = useState<EmissionInput>(toInput(facility.id, year, month, edit));
  const [override, setOverride] = useState(!!edit?.total_overridden);
  const [issues, setIssues] = useState<Issue[]>([]);
  const [message, setMessage] = useState("");
  const [saved, setSaved] = useState("");
  const [busy, setBusy] = useState(false);

  const set = (k: keyof EmissionInput) => (e: { target: { value: string } }) => {
    setV((x) => ({ ...x, [k]: e.target.value }));
    setIssues((is) => is.filter((i) => i.field !== k));
    setSaved("");
  };

  // The total the person sees is added up from the three gases as they type. The database repeats the sum when it saves.
  const sum = useMemo(() => {
    const [a, b, c] = [num(v.co2), num(v.ch4), num(v.n2o)];
    return a === null || b === null || c === null ? null : Math.round((a + b + c) * 1000) / 1000;
  }, [v.co2, v.ch4, v.n2o]);

  async function save(addNext: boolean) {
    const token = getToken();
    if (!token || busy) return;
    setBusy(true);
    setIssues([]);
    setMessage("");
    setSaved("");
    try {
      const body: EmissionInput = { ...v, facilityId: facility.id, year, month, total: override ? v.total : "", totalOverrideReason: override ? v.totalOverrideReason : "" };
      const out = await ghg.saveRecord(token, body, edit?.id);
      const label = `${out.record.emission_category}, ${out.record.emission_source}`;
      setSaved(`Saved ${label}: ${fmt(out.record.total)} tonnes CO2e.`);
      // Findings that do not stop a save are shown, so a gap is never hidden.
      setIssues(out.issues);
      if (addNext || !edit) {
        // keep the facility, month and method; clear what belongs to one source
        setV((x) => ({ ...x, emissionCategory: "", emissionSource: "", activity: "", co2: "", ch4: "", n2o: "", total: "", totalOverrideReason: "", comments: "", evidenceTag: x.evidenceTag }));
        setOverride(false);
      }
      onSaved(!!edit);
    } catch (err) {
      if (err instanceof GhgFailure) {
        setIssues(err.issues);
        setMessage(err.issues.length === 0 ? err.message : "");
      } else setMessage("Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const list = (name: string) => def.lists[name] ?? [];
  const fieldIssues = issues.filter((i) => i.severity === "error" && FIELD_KEYS.includes(i.field));
  const shown = issues.filter((i) => !fieldIssues.includes(i));
  const disabled = !canWrite;

  return (
    <form onSubmit={(e: FormEvent) => { e.preventDefault(); void save(false); }} noValidate>
      {message && <div className="mb-4"><Alert>{message}</Alert></div>}
      {saved && <div className="mb-4"><Alert tone="success">{saved}</Alert></div>}

      <Card title="2. Which method and source?" hint="Choose from NUPRC's own lists. The tool warns if Tier 1 is picked.">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <SelectField label="Framework adopted" name="frameworkAdopted" value={v.frameworkAdopted ?? ""} onChange={set("frameworkAdopted")} error={errorFor(issues, "frameworkAdopted")}>
            <option value="">Choose one</option>
            {list("framework_adopted").map((o) => <option key={o.value} value={o.value}>{o.value}</option>)}
          </SelectField>
          <SelectField label="Emission category" name="emissionCategory" value={v.emissionCategory} onChange={set("emissionCategory")} error={errorFor(issues, "emissionCategory")}>
            <option value="">Choose one</option>
            {list("emission_category").map((o) => <option key={o.value} value={o.value}>{o.value}</option>)}
          </SelectField>
          <SelectField label="Emission source" name="emissionSource" value={v.emissionSource} onChange={set("emissionSource")} error={errorFor(issues, "emissionSource")}>
            <option value="">Choose one</option>
            {list("emission_sources").map((o) => <option key={o.value} value={o.value}>{o.value}</option>)}
          </SelectField>
          <SelectField label="Activity" name="activity" optional value={v.activity ?? ""} onChange={set("activity")} error={errorFor(issues, "activity")}>
            <option value="">Not entered</option>
            {list("activity").map((o) => <option key={o.value} value={o.value}>{o.value}</option>)}
          </SelectField>
          <SelectField label="Sub-segment" name="subSegment" optional value={v.subSegment ?? ""} onChange={set("subSegment")} error={errorFor(issues, "subSegment")}>
            <option value="">Not entered</option>
            {list("sub_segment").map((o) => <option key={o.value} value={o.value}>{o.value}</option>)}
          </SelectField>
        </div>
      </Card>

      <Card title="3. How much was emitted? (tonnes CO2e)" hint="Type the three gases. The total is added up for you.">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <TextField label="CO2" name="co2" inputMode="decimal" value={v.co2 ?? ""} onChange={set("co2")} error={errorFor(issues, "co2")} />
          <TextField label="CH4" name="ch4" inputMode="decimal" value={v.ch4 ?? ""} onChange={set("ch4")} error={errorFor(issues, "ch4")} />
          <TextField label="N2O" name="n2o" inputMode="decimal" value={v.n2o ?? ""} onChange={set("n2o")} error={errorFor(issues, "n2o")} />
          <div>
            <p className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-gray-700">Total (calculated)</p>
            <p aria-live="polite" className="flex h-11 items-center rounded-lg bg-ghg-50 px-3 text-base font-semibold tabular-nums text-ghg-800">{override ? (num(v.total) !== null ? fmt(num(v.total)) : "Typed total") : sum === null ? "Waiting for the gases" : fmt(sum)}</p>
          </div>
        </div>
        <div className="mt-2">
          <CheckboxField label="Type a different total" checked={override} onChange={(on) => { setOverride(on); setIssues((is) => is.filter((i) => i.field !== "total")); }} disabled={disabled} />
        </div>
        {override && (
          <div className="mt-2 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <TextField label="Total (tonnes CO2e)" name="total" inputMode="decimal" value={v.total ?? ""} onChange={set("total")} error={errorFor(issues, "total")} />
            <TextField label="Reason for the different total" name="totalOverrideReason" placeholder="Required" value={v.totalOverrideReason ?? ""} onChange={set("totalOverrideReason")} />
          </div>
        )}
        <div className="mt-4">
          <TextAreaField label="Comments" name="comments" optional rows={2} value={v.comments ?? ""} onChange={set("comments")} hint="Assumptions, data gaps or an incident reference." />
        </div>
      </Card>

      <Card title="4. What proves these numbers?" hint="Pick how the figure was obtained. Attaching files comes in a later step.">
        <ChipChoice label="Evidence" value={v.evidenceTag ?? ""} onChange={(x) => { setV((p) => ({ ...p, evidenceTag: x })); setIssues((is) => is.filter((i) => i.field !== "evidenceTag")); }} options={list("evidence_tag").map((o) => ({ value: o.value, label: o.label ?? o.value }))} disabled={disabled} />
        {errorFor(issues, "evidenceTag") && <p role="alert" className="mt-2 text-sm text-red-700">{errorFor(issues, "evidenceTag")}</p>}
      </Card>

      {shown.length > 0 && (
        <div className="mb-4 rounded-lg bg-white p-5 sm:p-6">
          <h2 className="mb-3 text-base font-semibold text-gray-900">Check before the quarter is marked ready</h2>
          <IssueList issues={shown} />
        </div>
      )}

      {canWrite && (
        <div className="flex flex-wrap gap-3">
          <div className="w-60">
            <Button variant="ghg" type="button" loading={busy} loadingLabel="Saving" onClick={() => void save(true)}>
              {edit ? "Save changes" : "Save and add next source"}
            </Button>
          </div>
          {!edit && (
            <div className="w-40">
              <Button type="submit" variant="secondary" disabled={busy}>Save</Button>
            </div>
          )}
          {edit && (
            <div className="w-40">
              <Button variant="secondary" onClick={onCancel}>Cancel</Button>
            </div>
          )}
        </div>
      )}
    </form>
  );
}

function RowTable({ rows, onEdit, onChanged }: { rows: EmissionRow[]; onEdit: (r: EmissionRow) => void; onChanged: () => void }) {
  const { canWrite } = useGhg();
  const [confirming, setConfirming] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function remove(id: string) {
    const token = getToken();
    if (!token) return;
    setBusy(true);
    setError("");
    try {
      await ghg.removeRecord(token, id);
      setConfirming(null);
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  if (rows.length === 0) return null;
  return (
    <div tabIndex={0} className="overflow-x-auto rounded-lg bg-white focus-visible:outline-2 focus-visible:outline-primary-700">
      {error && <div className="p-4"><Alert>{error}</Alert></div>}
      <table className="w-full min-w-4xl text-left text-base">
        <caption className="sr-only">Emission rows for this month</caption>
        <thead>
          <tr className="border-b border-gray-200 text-sm text-gray-700">
            <th scope="col" className="px-5 py-3 font-normal">Category</th>
            <th scope="col" className="px-5 py-3 font-normal">Source</th>
            <th scope="col" className="px-5 py-3 font-normal">Framework</th>
            <th scope="col" className="px-5 py-3 text-right font-normal">CO2</th>
            <th scope="col" className="px-5 py-3 text-right font-normal">CH4</th>
            <th scope="col" className="px-5 py-3 text-right font-normal">N2O</th>
            <th scope="col" className="px-5 py-3 text-right font-normal">Total</th>
            <th scope="col" className="px-5 py-3 font-normal">Evidence</th>
            {canWrite && <th scope="col" className="px-5 py-3"><span className="sr-only">Actions</span></th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-200">
          {rows.map((r) => {
            const locked = !!r.submission_id;
            return (
              <tr key={r.id} className="align-top">
                <td className="px-5 py-3 font-semibold text-gray-900">{r.emission_category}</td>
                <td className="px-5 py-3 text-gray-900">{r.emission_source}</td>
                <td className="px-5 py-3 text-gray-900">{r.framework_adopted ?? <span className="text-amber-900">Missing</span>}</td>
                <td className="px-5 py-3 text-right tabular-nums text-gray-900">{r.co2 === null ? <span className="text-amber-900">Missing</span> : fmt(r.co2)}</td>
                <td className="px-5 py-3 text-right tabular-nums text-gray-900">{r.ch4 === null ? <span className="text-amber-900">Missing</span> : fmt(r.ch4)}</td>
                <td className="px-5 py-3 text-right tabular-nums text-gray-900">{r.n2o === null ? <span className="text-amber-900">Missing</span> : fmt(r.n2o)}</td>
                <td className="px-5 py-3 text-right font-semibold tabular-nums text-gray-900">{r.total === null ? <span className="font-normal text-amber-900">Incomplete</span> : fmt(r.total)}{r.total_overridden && <span className="ml-1 text-sm font-normal text-gray-700">(typed)</span>}</td>
                <td className="px-5 py-3 text-gray-900">{r.evidence_tag ? r.evidence_tag.replace(/_/g, " ") : <span className="text-amber-900">None</span>}</td>
                {canWrite && (
                  <td className="px-5 py-3 text-right">
                    {locked ? (
                      <span className="text-sm text-gray-700">Locked</span>
                    ) : confirming === r.id ? (
                      <span className="inline-flex flex-wrap items-center justify-end gap-2">
                        <span className="text-sm text-gray-900">Remove this row?</span>
                        <button type="button" disabled={busy} onClick={() => remove(r.id)} className="min-h-11 rounded-lg px-3 text-sm font-semibold text-red-800 hover:bg-red-50 disabled:opacity-60">Remove</button>
                        <button type="button" onClick={() => setConfirming(null)} className="min-h-11 rounded-lg px-3 text-sm text-gray-900 hover:bg-gray-100">Keep it</button>
                      </span>
                    ) : (
                      <span className="inline-flex gap-1">
                        <button type="button" onClick={() => onEdit(r)} className="min-h-11 rounded-lg px-3 text-sm font-semibold text-ghg-800 hover:bg-ghg-50">Edit</button>
                        <button type="button" onClick={() => setConfirming(r.id)} className="min-h-11 rounded-lg px-3 text-sm text-gray-900 hover:bg-gray-100">Remove</button>
                      </span>
                    )}
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
