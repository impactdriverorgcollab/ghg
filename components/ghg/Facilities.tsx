"use client";

import Link from "next/link";
import { useCallback, useState, type FormEvent } from "react";
import { Alert, Button, SelectField, TextField } from "@/components/ui/form";
import { GhgFailure, ghg, type FacilityInput, type Issue } from "@/lib/ghg";
import { downloadCsv } from "@/lib/csv";
import { getToken } from "@/lib/session";
import { CompanyGate } from "./CompanyGate";
import { useGhg } from "./GhgContext";
import { errorFor, Card, Empty, IssueList, PageTitle, ReadOnlyNotice } from "./ui";
import { Loaded, useResource } from "@/components/dashboard/resource";

const blank: FacilityInput = { concessionReference: "", fieldName: "", terrain: "", name: "", facilityType: "", latitude: "", longitude: "" };

/** Setting up the company's facilities: concession, field and facility, once. Everything else hangs off them. */
export function Facilities() {
  return <CompanyGate>{(companyId) => <Inner companyId={companyId} />}</CompanyGate>;
}

function Inner({ companyId }: { companyId: string }) {
  const { canWrite } = useGhg();
  const loadFacilities = useCallback((t: string) => ghg.facilities(t, companyId), [companyId]);
  const loadForm = useCallback((t: string) => ghg.form(t, "appendix-c"), []);
  const [res, reload] = useResource(loadFacilities);
  const [form] = useResource(loadForm);

  const [values, setValues] = useState<FacilityInput>(blank);
  const [issues, setIssues] = useState<Issue[]>([]);
  const [message, setMessage] = useState("");
  const [saved, setSaved] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: keyof FacilityInput) => (e: { target: { value: string } }) => {
    setValues((v) => ({ ...v, [k]: e.target.value }));
    setIssues((is) => is.filter((i) => i.field !== k));
    setSaved("");
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    const token = getToken();
    if (!token || busy) return;
    setBusy(true);
    setIssues([]);
    setMessage("");
    setSaved("");
    try {
      await ghg.addFacility(token, companyId, values);
      setSaved(`${values.name.trim()} was added.`);
      setValues(blank);
      reload();
    } catch (err) {
      if (err instanceof GhgFailure) {
        setIssues(err.issues);
        setMessage(err.issues.length === 0 ? err.message : "");
      } else setMessage("Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const terrains = form.kind === "ok" ? form.data.lists.location_terrain ?? [] : [];

  return (
    <div>
      <PageTitle title="Facilities">Each facility sits in a field, under a concession. Add them once. Source inventory and monthly emissions are entered against them.</PageTitle>
      <ReadOnlyNotice />

      <Loaded resource={res} reload={reload} empty={(d) => (d.length === 0 ? <Empty>No facilities yet. Add the first one below.</Empty> : null)}>
        {(rows) => (
          <>
          <div className="mb-3 max-w-52"><button type="button" onClick={() => downloadCsv("GHG_facilities.csv", ["Facility", "Type", "Field", "Concession", "Terrain", "Latitude", "Longitude", "Active"], rows.map((f) => [f.name, f.facility_type, f.field_name, f.concession, f.terrain, f.latitude ?? "Not provided", f.longitude ?? "Not provided", f.active ? "Yes" : "No"]))} className="min-h-11 w-full rounded-lg border border-gray-500 bg-white px-4 text-base font-semibold text-gray-900 hover:bg-gray-100">Download as CSV</button></div>
          <div tabIndex={0} className="mb-6 overflow-x-auto rounded-lg bg-white focus-visible:outline-2 focus-visible:outline-primary-700">
            <table className="w-full min-w-3xl text-left text-base">
              <caption className="sr-only">Facilities</caption>
              <thead>
                <tr className="border-b border-gray-200 text-sm text-gray-700">
                  <th scope="col" className="px-5 py-3 font-normal">Facility</th>
                  <th scope="col" className="px-5 py-3 font-normal">Type</th>
                  <th scope="col" className="px-5 py-3 font-normal">Field</th>
                  <th scope="col" className="px-5 py-3 font-normal">Concession</th>
                  <th scope="col" className="px-5 py-3 font-normal">Terrain</th>
                  <th scope="col" className="px-5 py-3 font-normal">Coordinates</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {rows.map((f) => (
                  <tr key={f.id}>
                    <td className="px-5 py-3 font-semibold text-gray-900">{f.name}</td>
                    <td className="px-5 py-3 text-gray-900">{f.facility_type}</td>
                    <td className="px-5 py-3 text-gray-900">{f.field_name}</td>
                    <td className="px-5 py-3 text-gray-900">{f.concession}</td>
                    <td className="px-5 py-3 text-gray-900">{f.terrain}</td>
                    <td className="px-5 py-3 tabular-nums text-gray-900">{f.latitude !== null && f.longitude !== null ? `${f.latitude}, ${f.longitude}` : "Not entered"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {rows.length > 0 && (
              <p className="border-t border-gray-200 px-5 py-3 text-sm text-gray-700">
                Next: <Link href="/ghg/sources" className="underline underline-offset-2">list each facility&apos;s sources</Link>, then <Link href="/ghg/emissions" className="underline underline-offset-2">enter monthly emissions</Link>.
              </p>
            )}
          </div>
          </>
        )}
      </Loaded>

      {canWrite && (
        <Card title="Add a facility" hint="These match the facility columns in NUPRC's Excel file.">
          <form onSubmit={submit} noValidate className="space-y-4">
            {message && <Alert>{message}</Alert>}
            {saved && <Alert tone="success">{saved}</Alert>}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <TextField label="Concession" name="concessionReference" placeholder="OML, OPL or PPL number" value={values.concessionReference} onChange={set("concessionReference")} error={errorFor(issues, "concessionReference")} />
              <TextField label="Field name" name="fieldName" placeholder="Field" value={values.fieldName} onChange={set("fieldName")} error={errorFor(issues, "fieldName")} />
              <SelectField label="Location (terrain)" name="terrain" value={values.terrain} onChange={set("terrain")} error={errorFor(issues, "terrain")}>
                <option value="">Choose one</option>
                {terrains.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.value}
                  </option>
                ))}
              </SelectField>
              <TextField label="Facility name" name="name" placeholder="Facility" value={values.name} onChange={set("name")} error={errorFor(issues, "name")} />
              <TextField label="Facility type" name="facilityType" placeholder="FPSO, CPF, flowstation, wellpad or platform" value={values.facilityType} onChange={set("facilityType")} error={errorFor(issues, "facilityType")} />
              <div className="grid grid-cols-2 gap-4">
                <TextField label="Latitude" name="latitude" inputMode="text" placeholder="4.5" optional value={values.latitude ?? ""} onChange={set("latitude")} error={errorFor(issues, "latitude")} />
                <TextField label="Longitude" name="longitude" inputMode="text" placeholder="6.2" optional value={values.longitude ?? ""} onChange={set("longitude")} error={errorFor(issues, "longitude")} />
              </div>
            </div>
            {issues.length > 0 && <IssueList issues={issues.filter((i) => !["concessionReference", "fieldName", "terrain", "name", "facilityType", "latitude", "longitude"].includes(i.field))} />}
            <div className="max-w-48">
              <Button variant="ghg" type="submit" loading={busy} loadingLabel="Saving">
                Add facility
              </Button>
            </div>
          </form>
        </Card>
      )}
    </div>
  );
}
