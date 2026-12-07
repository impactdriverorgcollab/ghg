"use client";

import { useCallback, useState, type FormEvent } from "react";
import { Loaded, useResource } from "@/components/dashboard/resource";
import { Alert, Button, SelectField, TextField } from "@/components/ui/form";
import { fmt, ghg, MONTHS } from "@/lib/ghg";
import { getToken } from "@/lib/session";
import { CompanyGate } from "./CompanyGate";
import { useGhg } from "./GhgContext";
import { Card, defaultQuarter, PageTitle, QuarterPicker, ReadOnlyNotice } from "./ui";

/**
 * The basis behind the monthly figures: fuel used, gas flared, the emission factor and where it came from, and the assessment
 * report and horizon used to convert gases. This is recorded and printed in the report (Section 4). The product does not calculate
 * emissions from it. The figures entered under Monthly emissions are the operator's own.
 */
export function Calculations() {
  return <CompanyGate>{(companyId) => <Inner companyId={companyId} />}</CompanyGate>;
}

const empty = { emissionSourceId: "", month: "", fuelUse: "", fuelUseUnit: "", flareVolume: "", flareVolumeUnit: "", emissionFactor: "", emissionFactorSource: "", gwpReport: "", gwpHorizon: "" };

function Inner({ companyId }: { companyId: string }) {
  const { company, canWrite } = useGhg();
  const [{ year, quarter }, setPeriod] = useState(defaultQuarter);
  const load = useCallback((t: string) => ghg.activity(t, companyId, year, quarter).then((d) => ({ ...d, year, quarter })), [companyId, year, quarter]);
  const [res, reload] = useResource(load);
  const [f, setF] = useState(empty);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const set = (k: keyof typeof empty) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const months = [quarter * 3 - 2, quarter * 3 - 1, quarter * 3];

  async function submit(e: FormEvent, firstSource: string) {
    e.preventDefault();
    const token = getToken();
    if (!token || busy) return;
    setBusy(true);
    setError("");
    setSaved("");
    try {
      await ghg.saveActivity(token, { ...f, emissionSourceId: f.emissionSourceId || firstSource, year, month: f.month || months[0] });
      setSaved("Saved.");
      setF({ ...empty, emissionSourceId: f.emissionSourceId, month: f.month });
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
      await ghg.removeActivity(token, id);
      reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Try again.");
    }
  }

  return (
    <div>
      <PageTitle eyebrow={company?.name} title={`Q${quarter} ${year} calculation basis`}>
        Record what each figure was worked out from: fuel used, gas flared, the emission factor and its source. It is printed in the report. Nothing here changes your emissions figures.
      </PageTitle>
      <QuarterPicker year={year} quarter={quarter} onChange={(y, q) => { setPeriod({ year: y, quarter: q }); setF(empty); }} />
      <ReadOnlyNotice />
      <Loaded resource={res} reload={reload}>
        {(d) => (
          <>
            {canWrite && (
              <Card title="Add or update a month for a source" hint="Saving again for the same source and month replaces what was there. Leave out what does not apply.">
                {d.sources.length === 0 ? (
                  <p className="text-base text-gray-700">Add the facility&apos;s sources first, under Source inventory.</p>
                ) : (
                  <form onSubmit={(e) => submit(e, d.sources[0].id)} className="grid max-w-3xl grid-cols-1 gap-4 sm:grid-cols-2" noValidate>
                    <SelectField label="Source" name="calcSource" value={f.emissionSourceId || d.sources[0].id} onChange={set("emissionSourceId")}>
                      {d.sources.map((s) => <option key={s.id} value={s.id}>{s.facility_name}: {s.source_category} / {s.equipment_type}</option>)}
                    </SelectField>
                    <SelectField label="Month" name="calcMonth" value={f.month || String(months[0])} onChange={set("month")}>
                      {months.map((m) => <option key={m} value={m}>{MONTHS[m - 1]}</option>)}
                    </SelectField>
                    <TextField label="Fuel use" name="calcFuel" optional inputMode="decimal" value={f.fuelUse} onChange={set("fuelUse")} />
                    <TextField label="Fuel unit" name="calcFuelUnit" optional placeholder="For example litres" value={f.fuelUseUnit} onChange={set("fuelUseUnit")} />
                    <TextField label="Flare volume" name="calcFlare" optional inputMode="decimal" value={f.flareVolume} onChange={set("flareVolume")} />
                    <TextField label="Flare unit" name="calcFlareUnit" optional placeholder="For example scf" value={f.flareVolumeUnit} onChange={set("flareVolumeUnit")} />
                    <TextField label="Emission factor" name="calcFactor" optional inputMode="decimal" value={f.emissionFactor} onChange={set("emissionFactor")} />
                    <TextField label="Where the factor comes from" name="calcFactorSource" optional placeholder="For example API Compendium" value={f.emissionFactorSource} onChange={set("emissionFactorSource")} />
                    <SelectField label="Assessment report for gas conversion" name="calcGwp" optional value={f.gwpReport} onChange={set("gwpReport")}>
                      <option value="">Not stated</option>
                      <option value="AR4">AR4</option>
                      <option value="AR5">AR5</option>
                      <option value="AR6">AR6</option>
                    </SelectField>
                    <SelectField label="Time horizon" name="calcHorizon" optional value={f.gwpHorizon} onChange={set("gwpHorizon")}>
                      <option value="">Not stated</option>
                      <option value="20">20 years</option>
                      <option value="100">100 years</option>
                    </SelectField>
                    <div className="space-y-3 sm:col-span-2">
                      {error && <Alert>{error}</Alert>}
                      {saved && <Alert tone="success">{saved}</Alert>}
                      <div className="max-w-48"><Button type="submit" variant="ghg" loading={busy} loadingLabel="Saving">Save</Button></div>
                    </div>
                  </form>
                )}
              </Card>
            )}
            <Card title={`Recorded for Q${d.quarter} ${d.year}`}>
              {d.rows.length === 0 ? (
                <p className="text-base text-gray-700">Nothing recorded for this quarter yet.</p>
              ) : (
                <ul className="divide-y divide-gray-200">
                  {d.rows.map((r) => (
                    <li key={r.id} className="flex flex-wrap items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
                      <div className="min-w-0">
                        <p className="text-base text-gray-900">{r.facility_name}: {r.source_category} / {r.equipment_type}, {MONTHS[r.month - 1]}</p>
                        <p className="text-sm text-gray-700">
                          Fuel {r.fuel_use === null ? "not entered" : `${fmt(r.fuel_use)} ${r.fuel_use_unit ?? ""}`}. Flare {r.flare_volume === null ? "not entered" : `${fmt(r.flare_volume)} ${r.flare_volume_unit ?? ""}`}.
                          Factor {r.emission_factor === null ? "not entered" : `${fmt(r.emission_factor, 6)} (${r.emission_factor_source})`}. Conversion {r.gwp_assessment_report ? `${r.gwp_assessment_report}, ${r.gwp_horizon_years ?? "horizon not stated"}${r.gwp_horizon_years ? " years" : ""}` : "not stated"}.
                        </p>
                      </div>
                      {canWrite && <button type="button" onClick={() => remove(r.id)} className="min-h-11 text-sm underline underline-offset-2">Remove</button>}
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
