"use client";

import { useCallback, useState, type FormEvent } from "react";
import { Loaded, useResource } from "@/components/dashboard/resource";
import { Alert, Button, SelectField, TextField } from "@/components/ui/form";
import { downloadCsv } from "@/lib/csv";
import { fmt, ghg, MONTHS } from "@/lib/ghg";
import { getToken } from "@/lib/session";
import { CompanyGate } from "./CompanyGate";
import { FacilityPicker } from "./FacilityPicker";
import { useGhg } from "./GhgContext";
import { ProductionImport } from "./ProductionImport";
import { Card, PageTitle, ReadOnlyNotice } from "./ui";

/** Barrels of oil equivalent per facility and month. The intensity figures (kg CO2e per boe) need these. */
export function Production() {
  return (
    <CompanyGate>
      {(companyId) => (
        <FacilityPicker companyId={companyId}>
          {(facility, picker) => <Inner companyId={companyId} facilityId={facility.id} picker={picker} />}
        </FacilityPicker>
      )}
    </CompanyGate>
  );
}

function Inner({ companyId, facilityId, picker }: { companyId: string; facilityId: string; picker: React.ReactNode }) {
  const { canWrite } = useGhg();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [boe, setBoe] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const load = useCallback((t: string) => ghg.production(t, companyId, year), [companyId, year]);
  const [res, reload] = useResource(load);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const token = getToken();
    if (!token || busy) return;
    setBusy(true);
    setError("");
    setSaved("");
    try {
      await ghg.saveProduction(token, { facilityId, year, month, boe, sourceNote: note });
      setSaved(`${MONTHS[month - 1]} ${year} saved.`);
      setBoe("");
      setNote("");
      reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageTitle title="Production volumes">
        Barrels of oil equivalent produced at each facility each month. They are used only to work out emissions intensity. If a month is missing, intensity is left blank, never guessed.
      </PageTitle>
      <ReadOnlyNotice />
      <Card title="Enter a month">
        <form onSubmit={submit} className="grid max-w-3xl grid-cols-1 gap-4 sm:grid-cols-2" noValidate>
          <div className="sm:col-span-2">{picker}</div>
          <SelectField label="Year" name="year" value={String(year)} onChange={(e) => setYear(Number(e.target.value))}>
            {Array.from({ length: 9 }, (_, i) => 2022 + i).map((y) => <option key={y} value={y}>{y}</option>)}
          </SelectField>
          <SelectField label="Month" name="month" value={String(month)} onChange={(e) => setMonth(Number(e.target.value))}>
            {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
          </SelectField>
          <TextField label="Production (boe)" name="boe" inputMode="decimal" value={boe} onChange={(e) => setBoe(e.target.value)} />
          <TextField label="Where the figure comes from" name="note" optional value={note} onChange={(e) => setNote(e.target.value)} placeholder="For example allocation sheet" />
          <div className="sm:col-span-2 space-y-3">
            {error && <Alert>{error}</Alert>}
            {saved && <Alert tone="success">{saved}</Alert>}
            <div className="max-w-48"><Button type="submit" variant="ghg" loading={busy} loadingLabel="Saving" disabled={!canWrite || !boe.trim()}>Save month</Button></div>
          </div>
        </form>
      </Card>

      <Card title={`Saved for ${year}`}>
        <Loaded resource={res} reload={reload} empty={(d) => (d.length === 0 ? "No production entered for this year yet." : null)}>
          {(rows) => (
            <>
            {rows.length > 0 && <div className="mb-3 max-w-52"><button type="button" onClick={() => downloadCsv(`GHG_production_${year}.csv`, ["Facility", "Year", "Month", "Production (boe)", "Source"], rows.map((r) => [r.facility_name, r.year, MONTHS[r.month - 1], r.boe, r.source_note ?? ""]))} className="min-h-11 w-full rounded-lg border border-gray-500 bg-white px-4 text-base font-semibold text-gray-900 hover:bg-gray-100">Download as CSV</button></div>}
            <div tabIndex={0} className="overflow-x-auto focus-visible:outline-2 focus-visible:outline-primary-700">
              <table className="w-full min-w-md text-left text-base">
                <caption className="sr-only">Production by facility and month</caption>
                <thead>
                  <tr className="border-b border-gray-200 text-sm text-gray-700">
                    <th scope="col" className="py-3 pr-4 font-normal">Facility</th>
                    <th scope="col" className="py-3 pr-4 font-normal">Month</th>
                    <th scope="col" className="py-3 pr-4 text-right font-normal">boe</th>
                    <th scope="col" className="py-3 pl-4 font-normal">Source</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {rows.map((r) => (
                    <tr key={r.id}>
                      <td className="py-3 pr-4 text-gray-900">{r.facility_name}</td>
                      <td className="py-3 pr-4 text-gray-900">{MONTHS[r.month - 1]}</td>
                      <td className="py-3 pr-4 text-right tabular-nums text-gray-900">{fmt(r.boe, 0)}</td>
                      <td className="py-3 pl-4 text-gray-700">{r.source_note ?? ""}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            </>
          )}
        </Loaded>
      </Card>
      {canWrite && <ProductionImport companyId={companyId} year={year} onSaved={reload} />}
    </div>
  );
}
