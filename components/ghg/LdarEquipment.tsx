"use client";

import { useCallback, useMemo, useState } from "react";
import { Loaded, useResource } from "@/components/dashboard/resource";
import { Alert, Button, SelectField } from "@/components/ui/form";
import { ghg, ldarApi, type EquipField, type LdarForms } from "@/lib/ghg";
import { getToken } from "@/lib/session";
import { CompanyGate } from "./CompanyGate";
import { useGhg } from "./GhgContext";
import { FieldGrid, opts, type FieldDef, type Values } from "./LdarForm";
import { YearPicker } from "./LdarOverview";
import { Card, PageTitle, ReadOnlyNotice } from "./ui";

/** Equipment data per facility (guidance 4.10): venting, flares, pneumatic devices, compressors, dehydrators, tanks. */
export function LdarEquipment() {
  return <CompanyGate>{(companyId) => <Inner companyId={companyId} />}</CompanyGate>;
}

function Inner({ companyId }: { companyId: string }) {
  const { canWrite, company } = useGhg();
  const [year, setYear] = useState(new Date().getFullYear());
  const [facilityId, setFacilityId] = useState("");
  const formsLoad = useCallback((t: string) => ldarApi.forms(t), []);
  const [forms, reloadForms] = useResource(formsLoad);
  const facLoad = useCallback((t: string) => ghg.facilities(t, companyId), [companyId]);
  const [facilities, reloadFac] = useResource(facLoad);
  return (
    <div>
      <PageTitle eyebrow={company?.name} title="Equipment data">For each facility, say what methane-emitting equipment it has and how it is controlled. Where a category does not apply, answer No at the top of its section and leave the rest empty.</PageTitle>
      {!canWrite && <ReadOnlyNotice />}
      <div className="mb-6 grid max-w-xl grid-cols-1 gap-4 sm:grid-cols-2">
        <Loaded resource={facilities} reload={reloadFac} empty={(d) => (d.length === 0 ? "Add a facility first." : null)}>
          {(facs) => (
            <SelectField label="Facility" name="equipFacility" value={facilityId || facs[0].id} onChange={(e) => setFacilityId(e.target.value)}>
              {facs.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
            </SelectField>
          )}
        </Loaded>
        <div><YearPicker year={year} onChange={setYear} /></div>
      </div>
      <Loaded resource={facilities} reload={reloadFac}>
        {(facs) => (
          <Loaded resource={forms} reload={reloadForms}>
            {(fm) => <Form key={`${facilityId || facs[0]?.id}-${year}`} forms={fm} facilityId={facilityId || facs[0]?.id} year={year} canWrite={canWrite} />}
          </Loaded>
        )}
      </Loaded>
    </div>
  );
}

const def = (f: EquipField, fm: LdarForms): FieldDef => ({
  key: f.key,
  label: f.label,
  type: f.type === "number" ? "number" : f.type === "yesno" ? "yesno" : f.type === "status" ? "select" : f.label.length > 70 ? "textarea" : "text",
  options: f.type === "status" ? opts(fm.lists.facilityStatus) : undefined,
});

function Form({ forms, facilityId, year, canWrite }: { forms: LdarForms; facilityId: string; year: number; canWrite: boolean }) {
  const load = useCallback((t: string) => ldarApi.equipment(t, facilityId, year), [facilityId, year]);
  const [res, reload] = useResource(load);
  return (
    <Loaded resource={res} reload={reload}>
      {(d) => <Fields forms={forms} facilityId={facilityId} year={year} canWrite={canWrite} initial={Object.fromEntries(Object.entries(d.data).map(([k, v]) => [k, String(v)]))} />}
    </Loaded>
  );
}

function Fields({ forms, facilityId, year, canWrite, initial }: { forms: LdarForms; facilityId: string; year: number; canWrite: boolean; initial: Values }) {
  const [v, setV] = useState<Values>(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const sections = useMemo(() => {
    const map = new Map<string, FieldDef[]>();
    for (const f of forms.equipmentFields) map.set(f.section, [...(map.get(f.section) ?? []), def(f, forms)]);
    return [...map.entries()];
  }, [forms]);
  async function save() {
    const token = getToken();
    if (!token || busy) return;
    setBusy(true);
    setError("");
    setSaved(false);
    try {
      await ldarApi.saveEquipment(token, facilityId, year, v);
      setSaved(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div>
      {sections.map(([title, fields]) => (
        <Card key={title} title={title}>
          <FieldGrid fields={fields} values={v} onChange={(k, val) => setV({ ...v, [k]: val })} disabled={!canWrite} idPrefix={`eq-${title.slice(0, 6)}`} />
        </Card>
      ))}
      {error && <div className="mb-4"><Alert>{error}</Alert></div>}
      {saved && <div className="mb-4"><Alert tone="success">Saved.</Alert></div>}
      {canWrite && <div className="max-w-48"><Button variant="ghg" loading={busy} loadingLabel="Saving" onClick={() => void save()}>Save equipment data</Button></div>}
    </div>
  );
}
