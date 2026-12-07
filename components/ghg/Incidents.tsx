"use client";

import { useCallback, useState, type FormEvent } from "react";
import { Loaded, useResource } from "@/components/dashboard/resource";
import { Alert, Button, SelectField, TextAreaField, TextField } from "@/components/ui/form";
import { fmt, ghg, type Facility, type Incident, type MarsNotification, type Mitigation } from "@/lib/ghg";
import { getToken } from "@/lib/session";
import { CompanyGate } from "./CompanyGate";
import { useGhg } from "./GhgContext";
import { Card, PageTitle, ReadOnlyNotice } from "./ui";

/** Unplanned incidents (with cause and action) and the measures taken to cut emissions. */
export function Incidents() {
  return <CompanyGate>{(companyId) => <Inner companyId={companyId} />}</CompanyGate>;
}

const MEASURE_STATUS = { planned: "Planned", in_progress: "In progress", complete: "Complete", abandoned: "Abandoned" } as const;

function Inner({ companyId }: { companyId: string }) {
  const loadFacilities = useCallback((t: string) => ghg.facilities(t, companyId), [companyId]);
  const [facilities] = useResource(loadFacilities);
  const list = facilities.kind === "ok" ? facilities.data : [];
  return (
    <div>
      <PageTitle title="Incidents and reduction measures">
        An incident can only be closed once it has a cause and an action taken. Reductions are shown only as you enter them.
      </PageTitle>
      <ReadOnlyNotice />
      <IncidentSection companyId={companyId} facilities={list} />
      <MarsSection companyId={companyId} facilities={list} />
      <MeasureSection companyId={companyId} facilities={list} />
    </div>
  );
}

function useSave() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const run = async (fn: (t: string) => Promise<unknown>, after: () => void) => {
    const token = getToken();
    if (!token || busy) return;
    setBusy(true);
    setError("");
    try {
      await fn(token);
      after();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, run };
}

function IncidentSection({ companyId, facilities }: { companyId: string; facilities: Facility[] }) {
  const { canWrite } = useGhg();
  const load = useCallback((t: string) => ghg.incidents(t, companyId), [companyId]);
  const [res, reload] = useResource(load);
  const empty = { facilityId: "", occurredOn: "", type: "", cause: "", abatementAction: "", sourceOfAlert: "", status: "open" };
  const [f, setF] = useState(empty);
  const [editing, setEditing] = useState<string | null>(null);
  const { busy, error, run } = useSave();
  const set = (k: keyof typeof empty) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const facilityId = f.facilityId || facilities[0]?.id || "";

  function submit(e: FormEvent) {
    e.preventDefault();
    run((t) => ghg.saveIncident(t, { ...f, facilityId }, editing ?? undefined), () => {
      setF(empty);
      setEditing(null);
      reload();
    });
  }
  function edit(i: Incident) {
    setEditing(i.id);
    setF({ facilityId: i.facility_id, occurredOn: i.occurred_on, type: i.type, cause: i.cause ?? "", abatementAction: i.abatement_action ?? "", sourceOfAlert: i.source_of_alert ?? "", status: i.status });
  }

  return (
    <Card title="Incidents" hint="Flaring outages, leaks, venting events and similar. NUPRC's guidance asks for the cause and the action taken.">
      <form onSubmit={submit} className="mb-6 grid max-w-3xl grid-cols-1 gap-4 sm:grid-cols-2" noValidate>
        <SelectField label="Facility" name="incFacility" value={facilityId} onChange={set("facilityId")}>
          {facilities.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
        </SelectField>
        <TextField label="Date it happened" name="incDate" type="date" value={f.occurredOn} onChange={set("occurredOn")} />
        <TextField label="What kind of incident" name="incType" value={f.type} onChange={set("type")} placeholder="For example flare outage" />
        <TextField label="How it was first noticed" name="incAlert" optional value={f.sourceOfAlert} onChange={set("sourceOfAlert")} />
        <div className="sm:col-span-2"><TextAreaField label="Cause" name="incCause" optional rows={2} value={f.cause} onChange={set("cause")} /></div>
        <div className="sm:col-span-2"><TextAreaField label="Action taken to stop it" name="incAction" optional rows={2} value={f.abatementAction} onChange={set("abatementAction")} /></div>
        <SelectField label="Status" name="incStatus" value={f.status} onChange={set("status")}>
          <option value="open">Open</option>
          <option value="closed">Closed (needs cause and action)</option>
        </SelectField>
        <div className="sm:col-span-2 space-y-3">
          {error && <Alert>{error}</Alert>}
          <div className="flex gap-3">
            <div className="w-48"><Button type="submit" variant="ghg" loading={busy} loadingLabel="Saving" disabled={!canWrite || !f.type.trim() || !f.occurredOn || facilities.length === 0}>{editing ? "Save changes" : "Add incident"}</Button></div>
            {editing && <div className="w-32"><Button variant="secondary" onClick={() => { setEditing(null); setF(empty); }}>Cancel</Button></div>}
          </div>
        </div>
      </form>

      <Loaded resource={res} reload={reload} empty={(d) => (d.length === 0 ? "No incidents recorded." : null)}>
        {(rows) => (
          <ul className="divide-y divide-gray-200">
            {rows.map((i) => (
              <li key={i.id} className="flex flex-wrap items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
                <div className="min-w-0">
                  <p className="text-base text-gray-900">{i.occurred_on}: {i.type} at {i.facility_name}</p>
                  <p className="text-sm text-gray-700">Cause: {i.cause ?? "Not provided"}. Action: {i.abatement_action ?? "Not provided"}.</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className={`rounded-full px-3 py-1 text-sm font-semibold ${i.status === "closed" ? "bg-ghg-50 text-ghg-800" : "bg-amber-50 text-amber-900"}`}>{i.status === "closed" ? "Closed" : "Open"}</span>
                  {canWrite && <button type="button" onClick={() => edit(i)} className="min-h-11 text-sm underline underline-offset-2">Edit</button>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Loaded>
    </Card>
  );
}

function MeasureSection({ companyId, facilities }: { companyId: string; facilities: Facility[] }) {
  const { canWrite } = useGhg();
  const load = useCallback((t: string) => ghg.mitigation(t, companyId), [companyId]);
  const [res, reload] = useResource(load);
  const empty = { description: "", facilityId: "", expected: "", actual: "", status: "planned" };
  const [f, setF] = useState(empty);
  const [editing, setEditing] = useState<string | null>(null);
  const { busy, error, run } = useSave();
  const set = (k: keyof typeof empty) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  function submit(e: FormEvent) {
    e.preventDefault();
    run((t) => ghg.saveMitigation(t, companyId, f, editing ?? undefined), () => {
      setF(empty);
      setEditing(null);
      reload();
    });
  }
  function edit(m: Mitigation) {
    setEditing(m.id);
    setF({ description: m.description, facilityId: m.facility_id ?? "", expected: m.expected?.toString() ?? "", actual: m.actual?.toString() ?? "", status: m.status });
  }

  return (
    <Card title="Reduction measures" hint="Tonnes CO2e. Leave expected or actual empty if it is not known yet.">
      <form onSubmit={submit} className="mb-6 grid max-w-3xl grid-cols-1 gap-4 sm:grid-cols-2" noValidate>
        <div className="sm:col-span-2"><TextField label="What is being done" name="mDesc" value={f.description} onChange={set("description")} placeholder="For example vapour recovery unit" /></div>
        <SelectField label="Facility" name="mFacility" optional value={f.facilityId} onChange={set("facilityId")}>
          <option value="">All facilities</option>
          {facilities.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
        </SelectField>
        <SelectField label="Status" name="mStatus" value={f.status} onChange={set("status")}>
          {Object.entries(MEASURE_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </SelectField>
        <TextField label="Expected reduction (tCO2e)" name="mExp" optional inputMode="decimal" value={f.expected} onChange={set("expected")} />
        <TextField label="Actual reduction (tCO2e)" name="mAct" optional inputMode="decimal" value={f.actual} onChange={set("actual")} />
        <div className="sm:col-span-2 space-y-3">
          {error && <Alert>{error}</Alert>}
          <div className="flex gap-3">
            <div className="w-48"><Button type="submit" variant="ghg" loading={busy} loadingLabel="Saving" disabled={!canWrite || !f.description.trim()}>{editing ? "Save changes" : "Add measure"}</Button></div>
            {editing && <div className="w-32"><Button variant="secondary" onClick={() => { setEditing(null); setF(empty); }}>Cancel</Button></div>}
          </div>
        </div>
      </form>

      <Loaded resource={res} reload={reload} empty={(d) => (d.length === 0 ? "No measures recorded." : null)}>
        {(rows) => (
          <ul className="divide-y divide-gray-200">
            {rows.map((m) => (
              <li key={m.id} className="flex flex-wrap items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
                <div className="min-w-0">
                  <p className="text-base text-gray-900">{m.description}</p>
                  <p className="text-sm text-gray-700">{m.facility_name ?? "All facilities"}. Expected {fmt(m.expected, 0)}, actual {fmt(m.actual, 0)} tCO2e. {MEASURE_STATUS[m.status]}.</p>
                </div>
                {canWrite && <button type="button" onClick={() => edit(m)} className="min-h-11 text-sm underline underline-offset-2">Edit</button>}
              </li>
            ))}
          </ul>
        )}
      </Loaded>
    </Card>
  );
}

const MARS_STATUS = { received: "Received", investigating: "Investigating", responded: "Responded", closed: "Closed" } as const;

/** Notifications about large methane releases sent through the IMEO MARS service. Our columns, kept deliberately small. */
function MarsSection({ companyId, facilities }: { companyId: string; facilities: Facility[] }) {
  const { canWrite } = useGhg();
  const load = useCallback((t: string) => ghg.mars(t, companyId), [companyId]);
  const [res, reload] = useResource(load);
  const empty = { facilityId: "", notifiedOn: "", reference: "", summary: "", status: "received", response: "", respondedOn: "" };
  const [f, setF] = useState(empty);
  const [editing, setEditing] = useState<string | null>(null);
  const { busy, error, run } = useSave();
  const set = (k: keyof typeof empty) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const facilityId = f.facilityId || facilities[0]?.id || "";

  function submit(e: FormEvent) {
    e.preventDefault();
    run((t) => ghg.saveMars(t, { ...f, facilityId }, editing ?? undefined), () => {
      setF(empty);
      setEditing(null);
      reload();
    });
  }
  function edit(m: MarsNotification) {
    setEditing(m.id);
    setF({ facilityId: m.facility_id, notifiedOn: m.notified_on, reference: m.reference ?? "", summary: m.summary, status: m.status, response: m.response ?? "", respondedOn: m.responded_on ?? "" });
  }

  return (
    <Card title="IMEO MARS notifications" hint="Super-pollutant (methane) alerts you were notified about, and how you responded. A notification can only be marked responded or closed once the response and its date are entered.">
      <form onSubmit={submit} className="mb-6 grid max-w-3xl grid-cols-1 gap-4 sm:grid-cols-2" noValidate>
        <SelectField label="Facility" name="marsFacility" value={facilityId} onChange={set("facilityId")}>
          {facilities.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
        </SelectField>
        <TextField label="Date notified" name="marsDate" type="date" value={f.notifiedOn} onChange={set("notifiedOn")} />
        <TextField label="Reference" name="marsRef" optional value={f.reference} onChange={set("reference")} />
        <SelectField label="Status" name="marsStatus" value={f.status} onChange={set("status")}>
          {Object.entries(MARS_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </SelectField>
        <div className="sm:col-span-2"><TextAreaField label="What it was about" name="marsSummary" rows={2} value={f.summary} onChange={set("summary")} /></div>
        <div className="sm:col-span-2"><TextAreaField label="Response" name="marsResponse" optional rows={2} value={f.response} onChange={set("response")} /></div>
        <TextField label="Date responded" name="marsRespDate" type="date" optional value={f.respondedOn} onChange={set("respondedOn")} />
        <div className="sm:col-span-2 space-y-3">
          {error && <Alert>{error}</Alert>}
          <div className="flex gap-3">
            <div className="w-56"><Button type="submit" variant="ghg" loading={busy} loadingLabel="Saving" disabled={!canWrite || !f.summary.trim() || !f.notifiedOn || facilities.length === 0}>{editing ? "Save changes" : "Add notification"}</Button></div>
            {editing && <div className="w-32"><Button variant="secondary" onClick={() => { setEditing(null); setF(empty); }}>Cancel</Button></div>}
          </div>
        </div>
      </form>

      <Loaded resource={res} reload={reload} empty={(d) => (d.length === 0 ? "No notifications recorded." : null)}>
        {(rows) => (
          <ul className="divide-y divide-gray-200">
            {rows.map((m) => (
              <li key={m.id} className="flex flex-wrap items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
                <div className="min-w-0">
                  <p className="text-base text-gray-900">{m.notified_on}: {m.summary} at {m.facility_name}{m.reference ? ` (${m.reference})` : ""}</p>
                  <p className="text-sm text-gray-700">{MARS_STATUS[m.status]}. Response: {m.response ?? "Not provided"}.</p>
                </div>
                {canWrite && <button type="button" onClick={() => edit(m)} className="min-h-11 text-sm underline underline-offset-2">Edit</button>}
              </li>
            ))}
          </ul>
        )}
      </Loaded>
    </Card>
  );
}
