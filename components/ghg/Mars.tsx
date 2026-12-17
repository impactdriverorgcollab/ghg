"use client";

import { useCallback, useState, type FormEvent, type ReactNode } from "react";
import { Loaded, useResource } from "@/components/dashboard/resource";
import { Alert, Button, CheckboxField, SelectField, TextAreaField, TextField } from "@/components/ui/form";
import { ghg, type Facility, type MarsNotification } from "@/lib/ghg";
import { FileButton } from "./ui";
import { getToken } from "@/lib/session";
import { useGhg } from "./GhgContext";
import { Card } from "./ui";

const STATUS = { received: "Received", investigating: "Investigating", responded: "Responded", closed: "Closed" } as const;
const TIER = { level_1: "Level 1: urgent, 30 day resolution", level_2: "Level 2: fast, 60 day", level_3: "Level 3: regular, 90 day" };
const SECTOR = { oil_gas_upstream: "Oil and gas, upstream", oil_gas_midstream: "Oil and gas, midstream", coal: "Coal", waste: "Waste", other: "Other" };
const VERIFY = { confirmed_emission: "Confirmed emission", permitted_operational_event: "Permitted operational event", false_positive: "False positive or not attributable", under_investigation: "Under investigation" };
const CONTEXT = { equipment_failure: "Equipment failure", seal_leak: "Seal leak", unlit_flare: "Unlit flare", maintenance_blowdown: "Maintenance blowdown", well_completion: "Well completion", emergency_venting: "Emergency venting", other: "Other" };
const METHOD = { ogi: "Optical gas imaging", drone_aerial: "Drone or aerial survey", continuous_sensor: "Continuous sensor", engineering_calculation: "Engineering calculation" };
const ACTION = { mitigation_completed: "Mitigation completed", mitigation_underway: "Mitigation underway", scheduled_for_turnaround: "Scheduled for turnaround", no_action_required: "No action required" };
const RATE = { t_per_hour: "Tonnes per hour", kg_per_hour: "Kilograms per hour" };

/** Whole days from today to the date. Negative means it has passed. */
const daysLeft = (iso: string) => {
  const n = Math.round((new Date(`${iso}T00:00:00`).getTime() - new Date(new Date().toDateString()).getTime()) / 86400000);
  return n > 1 ? `${n} days left` : n === 1 ? "1 day left" : n === 0 ? "today" : `${-n} ${n === -1 ? "day" : "days"} ago`;
};

const label = (m: Record<string, string>, k: string | null) => (k ? (m[k] ?? k) : "Not entered");

type Form = Record<string, string | boolean>;
const EMPTY: Form = {
  facilityId: "", notifiedOn: "", reference: "", status: "received", summary: "",
  priorityTier: "", potentialSource: "", detectedOn: "", detectedTimeUtc: "", satelliteSensor: "", latitude: "", longitude: "", emissionRate: "", emissionRateUnit: "", emissionRateUncertainty: "", sector: "", focalPoint: "",
  verificationStatus: "", operationalContext: "", equipmentTag: "", measurementMethod: "", releaseStartedOn: "", releaseEndedOn: "", methaneReleasedT: "", actionStatus: "", repairDescription: "", retaskingRequested: false,
  response: "", respondedOn: "",
};

function Choice({ name, text, value, options, set, optional = true }: { name: string; text: string; value: string; options: Record<string, string>; set: (v: string) => void; optional?: boolean }) {
  return (
    <SelectField label={text} name={name} optional={optional} value={value} onChange={(e) => set(e.target.value)}>
      <option value="">Not entered</option>
      {Object.entries(options).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
    </SelectField>
  );
}

function Part({ step, title, hint, children }: { step: string; title: string; hint: string; children: ReactNode }) {
  return (
    <section role="group" aria-label={`${step}. ${title}`} className="sm:col-span-2 grid grid-cols-1 gap-4 rounded-lg bg-canvas p-4 sm:grid-cols-2">
      <h3 className="text-base font-semibold text-gray-900 sm:col-span-2">{step}. {title}</h3>
      <p className="-mt-2 text-sm text-gray-700 sm:col-span-2">{hint}</p>
      {children}
    </section>
  );
}

function fromRow(m: MarsNotification): Form {
  const s = (v: string | number | null) => (v === null ? "" : String(v));
  return {
    facilityId: m.facility_id, notifiedOn: m.notified_on, reference: s(m.reference), status: m.status, summary: m.summary,
    priorityTier: s(m.priority_tier), potentialSource: s(m.potential_source), detectedOn: s(m.detected_on), detectedTimeUtc: s(m.detected_time_utc), satelliteSensor: s(m.satellite_sensor), latitude: s(m.latitude), longitude: s(m.longitude),
    emissionRate: s(m.emission_rate), emissionRateUnit: s(m.emission_rate_unit), emissionRateUncertainty: s(m.emission_rate_uncertainty), sector: s(m.sector), focalPoint: s(m.focal_point),
    verificationStatus: s(m.verification_status), operationalContext: s(m.operational_context), equipmentTag: s(m.equipment_tag), measurementMethod: s(m.measurement_method),
    releaseStartedOn: s(m.release_started_on), releaseEndedOn: s(m.release_ended_on), methaneReleasedT: s(m.methane_released_t), actionStatus: s(m.action_status), repairDescription: s(m.repair_description),
    retaskingRequested: m.retasking_requested, response: s(m.response), respondedOn: s(m.responded_on),
  };
}

/**
 * IMEO MARS methane alerts as two connected forms on one record: the alert and triage form, then the investigation and
 * feedback form. Every detail is optional except what identifies the alert. A blank stays blank.
 */
export function MarsSection({ companyId, facilities }: { companyId: string; facilities: Facility[] }) {
  const { canWrite } = useGhg();
  const load = useCallback((t: string) => ghg.mars(t, companyId), [companyId]);
  const [res, reload] = useResource(load);
  const [f, setF] = useState<Form>(EMPTY);
  const [editing, setEditing] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const str = (k: string) => String(f[k] ?? "");
  const set = (k: string) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const setV = (k: string) => (v: string) => setF({ ...f, [k]: v });
  const facilityId = str("facilityId") || facilities[0]?.id || "";

  async function submit(e: FormEvent) {
    e.preventDefault();
    const token = getToken();
    if (!token || busy) return;
    setBusy(true);
    setError("");
    try {
      await ghg.saveMars(token, { ...f, facilityId }, editing ?? undefined);
      setF(EMPTY);
      setEditing(null);
      reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card title="IMEO MARS methane alerts" hint="Two connected forms for one alert. First record the alert and triage it. Then record what the site found and did. Leave out anything you do not know. The date IMEO can publish an unanswered alert is worked out as 30 days after you were notified.">
      <div className="mb-6 flex flex-wrap gap-3">
        <div className="w-full sm:w-64"><FileButton path={`/companies/${companyId}/mars-export?format=docx`} label="Download register (Word)" /></div>
        <div className="w-full sm:w-64"><FileButton path={`/companies/${companyId}/mars-export?format=csv`} label="Download register (CSV)" /></div>
      </div>
      <form onSubmit={submit} className="mb-6 grid max-w-4xl grid-cols-1 gap-4 sm:grid-cols-2" noValidate>
        <Part step="1" title="Alert and triage" hint="Who sent it, where and when it was seen, and how urgent it is.">
          <SelectField label="Facility" name="marsFacility" value={facilityId} onChange={set("facilityId")}>
            {facilities.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
          </SelectField>
          <TextField label="Date notified" name="marsDate" type="date" value={str("notifiedOn")} onChange={set("notifiedOn")} />
          <TextField label="MARS notification ID" name="marsRef" optional value={str("reference")} onChange={set("reference")} />
          <Choice name="marsTier" text="Priority tier" value={str("priorityTier")} options={TIER} set={setV("priorityTier")} />
          <TextField label="Date of the satellite pass" name="marsDetected" type="date" optional value={str("detectedOn")} onChange={set("detectedOn")} />
          <TextField label="Time of the pass (UTC, like 14:35)" name="marsTime" optional value={str("detectedTimeUtc")} onChange={set("detectedTimeUtc")} />
          <TextField label="Satellite sensor" name="marsSensor" optional value={str("satelliteSensor")} onChange={set("satelliteSensor")} />
          <TextField label="Latitude" name="marsLat" inputMode="decimal" optional value={str("latitude")} onChange={set("latitude")} />
          <TextField label="Longitude" name="marsLon" inputMode="decimal" optional value={str("longitude")} onChange={set("longitude")} />
          <TextField label="Estimated emission rate" name="marsRate" inputMode="decimal" optional value={str("emissionRate")} onChange={set("emissionRate")} />
          <Choice name="marsRateUnit" text="Rate unit" value={str("emissionRateUnit")} options={RATE} set={setV("emissionRateUnit")} />
          <TextField label="Uncertainty of the rate" name="marsUncertainty" optional value={str("emissionRateUncertainty")} onChange={set("emissionRateUncertainty")} />
          <Choice name="marsSector" text="Sector" value={str("sector")} options={SECTOR} set={setV("sector")} />
          <TextField label="Likely source" name="marsSource" optional value={str("potentialSource")} onChange={set("potentialSource")} />
          <TextField label="Person responsible for the investigation" name="marsFocal" optional value={str("focalPoint")} onChange={set("focalPoint")} />
          <div className="sm:col-span-2"><TextAreaField label="What the alert was about" name="marsSummary" rows={2} value={str("summary")} onChange={set("summary")} /></div>
        </Part>

        <Part step="2" title="Investigation and feedback" hint="What the site team found, how much was released, what was done, and the answer sent back to IMEO.">
          <Choice name="marsVerify" text="What was found" value={str("verificationStatus")} options={VERIFY} set={setV("verificationStatus")} />
          <Choice name="marsContext" text="Operational context" value={str("operationalContext")} options={CONTEXT} set={setV("operationalContext")} />
          <TextField label="Equipment or component tag" name="marsTag" optional value={str("equipmentTag")} onChange={set("equipmentTag")} />
          <Choice name="marsMethod" text="How it was measured on site" value={str("measurementMethod")} options={METHOD} set={setV("measurementMethod")} />
          <TextField label="Release started" name="marsStart" type="date" optional value={str("releaseStartedOn")} onChange={set("releaseStartedOn")} />
          <TextField label="Release ended" name="marsEnd" type="date" optional value={str("releaseEndedOn")} onChange={set("releaseEndedOn")} />
          <TextField label="Methane released (tonnes)" name="marsReleased" inputMode="decimal" optional value={str("methaneReleasedT")} onChange={set("methaneReleasedT")} />
          <Choice name="marsAction" text="Action status" value={str("actionStatus")} options={ACTION} set={setV("actionStatus")} />
          <div className="sm:col-span-2"><TextAreaField label="Repair or intervention carried out" name="marsRepair" optional rows={2} value={str("repairDescription")} onChange={set("repairDescription")} /></div>
          <div className="sm:col-span-2"><CheckboxField label="Ask IMEO for a new satellite pass to confirm the plume has stopped" checked={f.retaskingRequested === true} onChange={(v) => setF({ ...f, retaskingRequested: v })} /></div>
          <p className="text-sm text-gray-700 sm:col-span-2">Save the alert first, then attach plume images, survey stills, work orders or sensor logs to it from the list below.</p>
          <SelectField label="Status of this alert" name="marsStatus" value={str("status")} onChange={set("status")}>
            {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </SelectField>
          <TextField label="Date the answer was sent to IMEO" name="marsRespDate" type="date" optional value={str("respondedOn")} onChange={set("respondedOn")} />
          <div className="sm:col-span-2"><TextAreaField label="Answer sent to IMEO" name="marsResponse" optional rows={2} value={str("response")} onChange={set("response")} /></div>
        </Part>

        <div className="sm:col-span-2 space-y-3">
          {error && <Alert>{error}</Alert>}
          <div className="flex gap-3">
            <div className="w-56"><Button type="submit" variant="ghg" loading={busy} loadingLabel="Saving" disabled={!canWrite || !str("summary").trim() || !str("notifiedOn") || facilities.length === 0}>{editing ? "Save changes" : "Add alert"}</Button></div>
            {editing && <div className="w-32"><Button variant="secondary" onClick={() => { setEditing(null); setF(EMPTY); }}>Cancel</Button></div>}
          </div>
        </div>
      </form>

      <Loaded resource={res} reload={reload} empty={(d) => (d.length === 0 ? "No alerts recorded." : null)}>
        {(rows) => (
          <ul className="divide-y divide-gray-200">
            {rows.map((m) => (
              <li key={m.id} className="flex flex-wrap items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
                <div className="min-w-0 space-y-1">
                  <p className="text-base text-gray-900">{m.notified_on}: {m.summary} at {m.facility_name}{m.reference ? ` (${m.reference})` : ""}</p>
                  <p className="text-sm text-gray-700">{STATUS[m.status]}. {m.priority_tier ? `${label(TIER, m.priority_tier)}. ` : ""}{m.status === "received" || m.status === "investigating" ? `Public listing date if unanswered: ${m.disclosure_deadline}, ${daysLeft(m.disclosure_deadline)}. ` : ""}</p>
                  <p className="text-sm text-gray-700">Found: {label(VERIFY, m.verification_status)}. Action: {label(ACTION, m.action_status)}. Methane released: {m.methane_released_t === null ? "Not entered" : `${m.methane_released_t} tonnes`}.</p>
                  <p className="text-sm text-gray-700">Answer to IMEO: {m.response ?? "Not provided"}.</p>
                  <MarsFiles m={m} canWrite={canWrite} onChanged={reload} />
                </div>
                {canWrite && <button type="button" onClick={() => { setEditing(m.id); setF(fromRow(m)); window.scrollTo({ top: 0, behavior: "smooth" }); }} className="min-h-11 text-sm underline underline-offset-2">Edit</button>}
              </li>
            ))}
          </ul>
        )}
      </Loaded>
    </Card>
  );
}

/** Files on one alert: plume images, survey stills, work orders, sensor logs. Checked and virus scanned like evidence files. */
function MarsFiles({ m, canWrite, onChanged }: { m: MarsNotification; canWrite: boolean; onChanged: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [key, setKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function act(fn: (t: string) => Promise<unknown>) {
    const token = getToken();
    if (!token || busy) return;
    setBusy(true);
    setError("");
    try {
      await fn(token);
      setFile(null);
      setKey((n) => n + 1);
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-2 pt-1">
      {m.files.length === 0 ? <p className="text-sm text-gray-700">No files attached.</p> : (
        <ul className="space-y-1">
          {m.files.map((f) => (
            <li key={f.id} className="flex flex-wrap items-center gap-3 text-sm text-gray-900">
              <span className="min-w-0 break-words">{f.file_name}</span>
              <span className="text-gray-700">{f.scan_status === "clean" ? "Virus checked" : "Not virus checked"}</span>
              <FileButton path={`/mars-files/${f.id}`} label="Download" />
              {canWrite && <button type="button" disabled={busy} onClick={() => void act((t) => ghg.removeMarsFile(t, f.id))} className="min-h-11 underline underline-offset-2">Remove {f.file_name}</button>}
            </li>
          ))}
        </ul>
      )}
      {canWrite && (
        <div className="flex flex-wrap items-center gap-3">
          <input key={key} type="file" aria-label={`Attach a file to the alert of ${m.notified_on}`} accept=".pdf,.png,.jpg,.jpeg,.xlsx,.docx,.csv,.txt" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="block min-h-11 max-w-xs rounded-lg border border-gray-500 bg-white px-3 py-2 text-sm text-gray-900 file:mr-3 file:rounded-lg file:border-0 file:bg-gray-100 file:px-3 file:py-1 file:font-semibold file:text-gray-900" />
          <div className="w-40"><Button variant="secondary" loading={busy} loadingLabel="Attaching" disabled={!file} onClick={() => file && void act((t) => ghg.addMarsFile(t, m.id, file, ""))}>Attach file</Button></div>
        </div>
      )}
      {error && <Alert>{error}</Alert>}
    </div>
  );
}
