"use client";

import { useCallback, useState, type FormEvent } from "react";
import { Loaded, useResource } from "@/components/dashboard/resource";
import { Alert, Button, SelectField, TextField } from "@/components/ui/form";
import { fmt, ghg, type TargetProgress } from "@/lib/ghg";
import { getToken } from "@/lib/session";
import { CompanyGate } from "./CompanyGate";
import { useGhg } from "./GhgContext";
import { Card, FileButton, PageTitle, ReadOnlyNotice } from "./ui";

const STATUS: Record<string, { label: string; look: string }> = {
  on_track: { label: "On track", look: "bg-ghg-50 text-ghg-800" },
  behind: { label: "Behind", look: "bg-red-50 text-red-900" },
  incomplete: { label: "Year not complete, not judged", look: "bg-gray-100 text-gray-900" },
  no_data: { label: "No data yet", look: "bg-gray-100 text-gray-900" },
  base: { label: "Base year", look: "bg-gray-100 text-gray-900" },
};

/** Reduction targets against a base year. A year is judged only when all twelve months are entered with all three gases. */
export function Targets() {
  return <CompanyGate>{(companyId) => <Inner companyId={companyId} />}</CompanyGate>;
}

function Inner({ companyId }: { companyId: string }) {
  const { canWrite } = useGhg();
  const load = useCallback((t: string) => ghg.targetProgress(t, companyId), [companyId]);
  const [res, reload] = useResource(load);
  const [description, setDescription] = useState("");
  const [baseYear, setBaseYear] = useState("");
  const [targetYear, setTargetYear] = useState("");
  const [pct, setPct] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: FormEvent) {
    e.preventDefault();
    const token = getToken();
    if (!token || busy) return;
    setBusy(true);
    setError("");
    try {
      await ghg.addTarget(token, companyId, { description, baseYear, targetYear, reductionPct: pct });
      setDescription("");
      setPct("");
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
    try {
      await ghg.removeTarget(token, companyId, id);
      reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Try again.");
    }
  }

  const years = Array.from({ length: 31 }, (_, i) => 2000 + i);
  return (
    <div>
      <PageTitle title="Reduction targets">
        Set a target against a base year. Setting one also switches on the check that three earlier years of data exist. Progress is judged only on a complete year, and the expected path is a straight line from the base year to the target year.
      </PageTitle>
      <ReadOnlyNotice />
      <div className="mb-4 flex flex-wrap gap-3">
        <div className="w-full sm:w-64"><FileButton path={`/companies/${companyId}/targets-export?format=docx`} label="Download targets (Word)" /></div>
        <div className="w-full sm:w-64"><FileButton path={`/companies/${companyId}/targets-export?format=csv`} label="Download targets (CSV)" /></div>
      </div>
      <Card title="Add a target">
        <form onSubmit={submit} className="grid max-w-3xl grid-cols-1 gap-4 sm:grid-cols-3" noValidate>
          <div className="sm:col-span-3"><TextField label="What is the target" name="tDesc" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="For example cut flaring emissions" /></div>
          <SelectField label="Base year" name="tBase" value={baseYear} onChange={(e) => setBaseYear(e.target.value)}>
            <option value="">Choose a year</option>
            {years.map((y) => <option key={y} value={y}>{y}</option>)}
          </SelectField>
          <SelectField label="Target year" name="tTarget" value={targetYear} onChange={(e) => setTargetYear(e.target.value)}>
            <option value="">Choose a year</option>
            {years.map((y) => <option key={y} value={y}>{y}</option>)}
          </SelectField>
          <TextField label="Reduction (%)" name="tPct" inputMode="decimal" value={pct} onChange={(e) => setPct(e.target.value)} />
          <div className="sm:col-span-3 space-y-3">
            {error && <Alert>{error}</Alert>}
            <div className="max-w-48"><Button type="submit" variant="ghg" loading={busy} loadingLabel="Saving" disabled={!canWrite || !description.trim() || !pct.trim() || !baseYear || !targetYear}>Add target</Button></div>
          </div>
        </form>
      </Card>

      <Loaded resource={res} reload={reload} empty={(d) => (d.length === 0 ? "No target set yet." : null)}>
        {(targets) => (
          <>
            {targets.map((t) => (
              <Progress key={t.id} t={t} canWrite={canWrite} onRemove={() => remove(t.id)} />
            ))}
          </>
        )}
      </Loaded>
    </div>
  );
}

function Progress({ t, canWrite, onRemove }: { t: TargetProgress; canWrite: boolean; onRemove: () => void }) {
  return (
    <Card title={t.description} hint={`${t.reductionPct}% below ${t.baseYear} by ${t.targetYear}${t.targetTotal !== null ? `, which is ${fmt(t.targetTotal, 0)} tonnes CO2e` : ""}.`}>
      {t.note && <p className="mb-3 rounded-lg bg-amber-50 px-4 py-3 text-base text-amber-950">{t.note}</p>}
      <div tabIndex={0} className="overflow-x-auto focus-visible:outline-2 focus-visible:outline-primary-700">
        <table className="w-full min-w-md text-left text-base">
          <caption className="sr-only">Progress by year for {t.description}</caption>
          <thead>
            <tr className="border-b border-gray-200 text-sm text-gray-700">
              <th scope="col" className="py-2 pr-4 font-normal">Year</th>
              <th scope="col" className="py-2 pr-4 text-right font-normal">Actual (tCO2e)</th>
              <th scope="col" className="py-2 pr-4 text-right font-normal">Expected (tCO2e)</th>
              <th scope="col" className="py-2 font-normal">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {t.years.map((y) => (
              <tr key={y.year}>
                <td className="py-2 pr-4 text-gray-900">{y.year}</td>
                <td className="py-2 pr-4 text-right tabular-nums text-gray-900">{y.actual === null ? "Not available" : fmt(y.actual, 0)}</td>
                <td className="py-2 pr-4 text-right tabular-nums text-gray-900">{y.expected === null ? "Not available" : fmt(y.expected, 0)}</td>
                <td className="py-2"><span className={`inline-block whitespace-nowrap rounded-full px-3 py-1 text-sm font-semibold ${STATUS[y.status].look}`}>{STATUS[y.status].label}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {canWrite && <button type="button" onClick={onRemove} className="mt-3 min-h-11 text-sm underline underline-offset-2">Remove this target</button>}
    </Card>
  );
}
