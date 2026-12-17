"use client";

import { useCallback, useState, type FormEvent } from "react";
import { Alert, Button, CheckboxField, SelectField, TextField } from "@/components/ui/form";
import { GhgFailure, ghg, type Facility, type FormDefinition, type Issue, type Source, type SourceInput } from "@/lib/ghg";
import { getToken } from "@/lib/session";
import { CompanyGate } from "./CompanyGate";
import { FacilityPicker } from "./FacilityPicker";
import { useGhg } from "./GhgContext";
import { Card, Empty, errorFor, IssueList, PageTitle, ReadOnlyNotice } from "./ui";
import { Loaded, useResource } from "@/components/dashboard/resource";

const POLLUTANTS = ["CH4", "CO2", "NOx"];
const FIELD_KEYS = ["sourceCategory", "equipmentType", "quantity", "segment", "pollutants", "quantificationMethod", "uncertaintyPct", "uncertaintyRating"];
const blank: SourceInput = { sourceCategory: "", equipmentType: "", quantity: "", segment: "", pollutants: [], quantificationMethod: "", uncertaintyPct: "", uncertaintyRating: "" };

/** Appendix A: one row per source type per facility. */
export function Sources() {
  return <CompanyGate>{(companyId) => <FacilityPicker companyId={companyId}>{(facility, picker) => <ForFacility facility={facility} picker={picker} />}</FacilityPicker>}</CompanyGate>;
}

function ForFacility({ facility, picker }: { facility: Facility; picker: React.ReactNode }) {
  const { canWrite } = useGhg();
  const loadSources = useCallback((t: string) => ghg.sources(t, facility.id), [facility.id]);
  const loadForm = useCallback((t: string) => ghg.form(t, "appendix-a"), []);
  const [res, reload] = useResource(loadSources);
  const [form] = useResource(loadForm);
  const def: FormDefinition | null = form.kind === "ok" ? form.data : null;
  const [edit, setEdit] = useState<Source | null>(null);

  return (
    <div>
      <PageTitle eyebrow="Appendix A" title="Source inventory">One row per source type, per facility. It lists every flare, vent, tank and engine that can emit.</PageTitle>
      <ReadOnlyNotice />
      <div className="mb-4 max-w-md">{picker}</div>

      <Loaded resource={res} reload={reload} empty={(d) => (d.length === 0 ? <Empty>No sources listed for {facility.name} yet.{canWrite ? " Add the first one below." : ""}</Empty> : null)}>
        {(rows) => <SourceTable rows={rows} facilityId={facility.id} onChanged={reload} onEdit={setEdit} canWrite={canWrite} />}
      </Loaded>

      {canWrite && def && <SourceForm key={`${facility.id}-${edit?.id ?? "new"}`} facility={facility} def={def} edit={edit} onDone={() => { setEdit(null); reload(); }} onCancel={() => setEdit(null)} />}
    </div>
  );
}

function SourceTable({ rows, facilityId, onChanged, onEdit, canWrite }: { rows: Source[]; facilityId: string; onChanged: () => void; onEdit: (s: Source) => void; canWrite: boolean }) {
  const [confirming, setConfirming] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  if (rows.length === 0) return null;

  async function remove(id: string) {
    const token = getToken();
    if (!token) return;
    setBusy(true);
    setError("");
    try {
      await ghg.removeSource(token, facilityId, id);
      setConfirming(null);
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div tabIndex={0} className="mb-6 overflow-x-auto rounded-lg bg-white focus-visible:outline-2 focus-visible:outline-primary-700">
      {error && <div className="p-4"><Alert>{error}</Alert></div>}
      <table className="w-full min-w-4xl text-left text-base">
        <caption className="sr-only">Sources at this facility</caption>
        <thead>
          <tr className="border-b border-gray-200 text-sm text-gray-700">
            <th scope="col" className="px-5 py-3 font-normal">Source category</th>
            <th scope="col" className="px-5 py-3 font-normal">Equipment</th>
            <th scope="col" className="px-5 py-3 font-normal">Quantity</th>
            <th scope="col" className="px-5 py-3 font-normal">Segment</th>
            <th scope="col" className="px-5 py-3 font-normal">Pollutants</th>
            <th scope="col" className="px-5 py-3 font-normal">Method</th>
            <th scope="col" className="px-5 py-3 font-normal">Uncertainty</th>
            {canWrite && <th scope="col" className="px-5 py-3"><span className="sr-only">Actions</span></th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-200">
          {rows.map((s) => (
            <tr key={s.id} className="align-top">
              <td className="px-5 py-3 font-semibold text-gray-900">{s.source_category}</td>
              <td className="px-5 py-3 text-gray-900">{s.equipment_type}</td>
              <td className="px-5 py-3 tabular-nums text-gray-900">{s.quantity ?? "Not entered"}</td>
              <td className="px-5 py-3 text-gray-900">{s.segment ?? "Not entered"}</td>
              <td className="px-5 py-3 text-gray-900">{s.pollutants.length ? s.pollutants.join(", ") : "Not entered"}</td>
              <td className="px-5 py-3 text-gray-900">{s.quantification_method ?? "Not entered"}</td>
              <td className="px-5 py-3 text-gray-900">{s.uncertainty_pct !== null ? `${s.uncertainty_pct}%` : s.uncertainty_rating ?? <span className="text-amber-900">Missing</span>}</td>
              {canWrite && (
                <td className="px-5 py-3 text-right">
                  {confirming === s.id ? (
                    <span className="inline-flex flex-wrap items-center justify-end gap-2">
                      <span className="text-sm text-gray-900">Remove this row?</span>
                      <button type="button" disabled={busy} onClick={() => remove(s.id)} className="min-h-11 rounded-lg px-3 text-sm font-semibold text-red-800 hover:bg-red-50 disabled:opacity-60">Remove</button>
                      <button type="button" onClick={() => setConfirming(null)} className="min-h-11 rounded-lg px-3 text-sm text-gray-900 hover:bg-gray-100">Keep it</button>
                    </span>
                  ) : (
                    <span className="inline-flex gap-1">
                      <button type="button" onClick={() => onEdit(s)} className="min-h-11 rounded-lg px-3 text-sm font-semibold text-ghg-800 hover:bg-ghg-50">Edit</button>
                      <button type="button" onClick={() => setConfirming(s.id)} className="min-h-11 rounded-lg px-3 text-sm text-gray-900 hover:bg-gray-100">Remove</button>
                    </span>
                  )}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function toInput(s: Source | null): SourceInput {
  if (!s) return blank;
  return { sourceCategory: s.source_category, equipmentType: s.equipment_type, quantity: s.quantity?.toString() ?? "", segment: s.segment ?? "", pollutants: s.pollutants, quantificationMethod: s.quantification_method ?? "", uncertaintyPct: s.uncertainty_pct?.toString() ?? "", uncertaintyRating: s.uncertainty_rating ?? "" };
}

function SourceForm({ facility, def, edit, onDone, onCancel }: { facility: Facility; def: FormDefinition; edit: Source | null; onDone: () => void; onCancel: () => void }) {
  const [values, setValues] = useState<SourceInput>(toInput(edit));
  const editing = edit?.id ?? null;
  const [issues, setIssues] = useState<Issue[]>([]);
  const [message, setMessage] = useState("");
  const [saved, setSaved] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: keyof SourceInput) => (e: { target: { value: string } }) => {
    setValues((v) => ({ ...v, [k]: e.target.value }));
    setIssues((is) => is.filter((i) => i.field !== k));
    setSaved("");
  };
  const togglePollutant = (p: string, on: boolean) => setValues((v) => ({ ...v, pollutants: on ? [...(v.pollutants ?? []), p] : (v.pollutants ?? []).filter((x) => x !== p) }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    const token = getToken();
    if (!token || busy) return;
    setBusy(true);
    setIssues([]);
    setMessage("");
    setSaved("");
    try {
      const out = await ghg.saveSource(token, facility.id, values, editing ?? undefined);
      setIssues(out.issues);
      setSaved(`${values.sourceCategory}, ${values.equipmentType} was saved.`);
      setValues(blank);
      onDone();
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
  const rest = issues.filter((i) => !(i.severity === "error" && FIELD_KEYS.includes(i.field)));

  return (
    <Card title={editing ? "Change this source" : "Add a source"} hint={`For ${facility.name}. The source categories are the template's own thirteen.`}>
      <form onSubmit={submit} noValidate className="space-y-4">
        {message && <Alert>{message}</Alert>}
        {saved && <Alert tone="success">{saved}</Alert>}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <SelectField label="Source category" name="sourceCategory" value={values.sourceCategory} onChange={set("sourceCategory")} error={errorFor(issues, "sourceCategory")}>
            <option value="">Choose one</option>
            {list("source_category").map((c) => (
              <option key={c.value} value={c.value}>{c.value}</option>
            ))}
          </SelectField>
          <TextField label="Equipment or source type" name="equipmentType" placeholder="For example Flare point, Vent stack" value={values.equipmentType} onChange={set("equipmentType")} error={errorFor(issues, "equipmentType")} />
          <TextField label="Quantity (number of units)" name="quantity" inputMode="numeric" optional value={values.quantity ?? ""} onChange={set("quantity")} error={errorFor(issues, "quantity")} />
          <SelectField label="Segment" name="segment" optional value={values.segment ?? ""} onChange={set("segment")} error={errorFor(issues, "segment")}>
            <option value="">Not entered</option>
            {list("segment").map((c) => (
              <option key={c.value} value={c.value}>{c.value}</option>
            ))}
          </SelectField>
          <TextField label="Quantification method" name="quantificationMethod" placeholder="Measured, Emission factor or Estimate" optional value={values.quantificationMethod ?? ""} onChange={set("quantificationMethod")} />
          <TextField label="Uncertainty (%)" name="uncertaintyPct" inputMode="decimal" optional hint="Or give a rating below." value={values.uncertaintyPct ?? ""} onChange={set("uncertaintyPct")} error={errorFor(issues, "uncertaintyPct")} />
          <TextField label="Uncertainty rating" name="uncertaintyRating" placeholder="For example low, medium or high" optional value={values.uncertaintyRating ?? ""} onChange={set("uncertaintyRating")} />
        </div>
        <fieldset>
          <legend className="mb-1.5 text-base text-gray-900">Pollutant emitted</legend>
          <div className="flex flex-wrap gap-x-6">
            {POLLUTANTS.map((p) => (
              <CheckboxField key={p} label={p} checked={(values.pollutants ?? []).includes(p)} onChange={(on) => togglePollutant(p, on)} />
            ))}
          </div>
          {errorFor(issues, "pollutants") && <p role="alert" className="mt-1 text-sm text-red-700">{errorFor(issues, "pollutants")}</p>}
        </fieldset>
        {rest.length > 0 && (
          <div>
            <p className="mb-2 text-sm font-semibold text-gray-900">Still to add before the quarter can be marked ready</p>
            <IssueList issues={rest} />
          </div>
        )}
        <div className="flex flex-wrap gap-3">
          <div className="w-48">
            <Button variant="ghg" type="submit" loading={busy} loadingLabel="Saving">{editing ? "Save changes" : "Add source"}</Button>
          </div>
          {editing && (
            <div className="w-40">
              <Button variant="secondary" onClick={onCancel}>Cancel</Button>
            </div>
          )}
        </div>
      </form>
    </Card>
  );
}
