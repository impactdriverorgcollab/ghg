"use client";

import { useCallback, useId, useMemo, useState } from "react";
import { Loaded, useResource } from "@/components/dashboard/resource";
import { Alert, Button, SelectField } from "@/components/ui/form";
import { ghg, ldarApi, type Facility, type LdarFile, type LdarForms, type LdarLeak, type LdarObservation, type LdarSurvey } from "@/lib/ghg";
import { getToken } from "@/lib/session";
import { CompanyGate } from "./CompanyGate";
import { useGhg } from "./GhgContext";
import { FieldGrid, opts, optsFrom, s, yn, type FieldDef, type Values } from "./LdarForm";
import { YearPicker } from "./LdarOverview";
import { Card, FileButton, PageTitle, ReadOnlyNotice } from "./ui";

function useRun() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const run = async (fn: (t: string) => Promise<unknown>, after?: () => void) => {
    const token = getToken();
    if (!token || busy) return;
    setBusy(true);
    setError("");
    try {
      await fn(token);
      after?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, run };
}

export function LdarSurveys() {
  return <CompanyGate>{(companyId) => <Inner companyId={companyId} />}</CompanyGate>;
}

function Inner({ companyId }: { companyId: string }) {
  const { canWrite, company } = useGhg();
  const [year, setYear] = useState(new Date().getFullYear());
  const formsLoad = useCallback((t: string) => ldarApi.forms(t), []);
  const [forms, reloadForms] = useResource(formsLoad);
  const facLoad = useCallback((t: string) => ghg.facilities(t, companyId), [companyId]);
  const [facilities, reloadFac] = useResource(facLoad);
  const load = useCallback(
    async (t: string) => {
      const [surveys, leaks, observations, files] = await Promise.all([ldarApi.surveys(t, companyId, year), ldarApi.leaks(t, companyId, year), ldarApi.observations(t, companyId, year), ldarApi.files(t, companyId, year)]);
      return { surveys, leaks, observations, files };
    },
    [companyId, year],
  );
  const [res, reload] = useResource(load);
  return (
    <div>
      <PageTitle eyebrow={company?.name} title="Surveys and leaks">Record each LDAR survey, then every leak found, from detection to repair, re-survey and closure. A leak keeps one reference throughout. Repair deadlines come from the Methane Guidelines.</PageTitle>
      {!canWrite && <ReadOnlyNotice />}
      <YearPicker year={year} onChange={setYear} />
      <Loaded resource={forms} reload={reloadForms}>
        {(fm) => (
          <Loaded resource={facilities} reload={reloadFac} empty={(d) => (d.length === 0 ? "Add a facility first." : null)}>
            {(facs) => (
              <Loaded resource={res} reload={reload}>
                {(d) => <Body forms={fm} facilities={facs} data={d} companyId={companyId} year={year} canWrite={canWrite} reload={reload} />}
              </Loaded>
            )}
          </Loaded>
        )}
      </Loaded>
    </div>
  );
}

interface Data { surveys: LdarSurvey[]; leaks: LdarLeak[]; observations: LdarObservation[]; files: LdarFile[] }

function surveyFields(fm: LdarForms, facilities: Facility[]): FieldDef[] {
  return [
    { key: "facilityId", label: "Facility", type: "select", required: true, options: facilities.map((f) => ({ value: f.id, label: f.name })) },
    { key: "surveyType", label: "Survey type", type: "select", required: true, options: optsFrom(fm.lists.surveyType === undefined ? {} : { internal: "Internal", third_party: "Third party" }) },
    { key: "surveyStart", label: "Survey start date", type: "date", required: true },
    { key: "surveyEnd", label: "Survey end date", type: "date" },
    { key: "provider", label: "Third-party service provider", type: "text" },
    { key: "technician", label: "LDAR technician name", type: "text" },
    { key: "trainingRef", label: "Training or competency reference", type: "text" },
    { key: "durationHr", label: "Survey duration (hours)", type: "number" },
    { key: "ambientTempC", label: "Ambient temperature (°C)", type: "number" },
    { key: "pressureKpa", label: "Barometric pressure (kPa)", type: "number" },
    { key: "windSpeedMs", label: "Wind speed (m/s)", type: "number" },
    { key: "conditions", label: "Other ambient conditions", type: "select", options: opts(fm.lists.conditions) },
    { key: "maxDistanceM", label: "Maximum survey or viewing distance (m)", type: "number" },
    { key: "detectionMethod", label: "Detection method", type: "select", options: opts(fm.lists.detectionMethod) },
    { key: "instrumentMake", label: "Instrument make", type: "text" },
    { key: "instrumentModel", label: "Instrument model", type: "text" },
    { key: "instrumentSerial", label: "Instrument serial number", type: "text" },
    { key: "dailyVerification", label: "Daily verification completed?", type: "yesno" },
    { key: "calibrationRef", label: "Verification or calibration record reference", type: "text" },
    { key: "coverage", label: "Survey coverage", type: "textarea", hint: "Process areas, equipment groups and component categories surveyed." },
    { key: "limitations", label: "Survey limitations", type: "textarea", hint: "Weather, access or interference that limited detection. Write None if there were none." },
    { key: "deviation", label: "Deviation from the monitoring plan", type: "textarea", hint: "State the deviation and why, or that there was none." },
  ];
}
const surveyValues = (x: LdarSurvey): Values => ({
  facilityId: x.facility_id, surveyType: x.survey_type, surveyStart: x.survey_start, surveyEnd: x.survey_end, provider: s(x.provider), technician: s(x.technician), trainingRef: s(x.training_ref), durationHr: s(x.duration_hr),
  ambientTempC: s(x.ambient_temp_c), pressureKpa: s(x.pressure_kpa), windSpeedMs: s(x.wind_speed_ms), conditions: s(x.conditions), maxDistanceM: s(x.max_distance_m), detectionMethod: s(x.detection_method),
  instrumentMake: s(x.instrument_make), instrumentModel: s(x.instrument_model), instrumentSerial: s(x.instrument_serial), dailyVerification: yn(x.daily_verification), calibrationRef: s(x.calibration_ref),
  coverage: s(x.coverage), limitations: s(x.limitations), deviation: s(x.deviation),
});

function Body({ forms, facilities, data, companyId, year, canWrite, reload }: { forms: LdarForms; facilities: Facility[]; data: Data; companyId: string; year: number; canWrite: boolean; reload: () => void }) {
  const [editing, setEditing] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [v, setV] = useState<Values>({});
  const { busy, error, run } = useRun();
  const fields = useMemo(() => surveyFields(forms, facilities), [forms, facilities]);
  const start = (x?: LdarSurvey) => {
    setV(x ? surveyValues(x) : { facilityId: facilities[0]?.id ?? "", surveyType: "third_party", surveyStart: `${year}-01-01` });
    setEditing(x?.id ?? null);
    setAdding(true);
  };
  const save = () => void run((t) => ldarApi.saveSurvey(t, v, editing ?? undefined), () => { setAdding(false); setEditing(null); reload(); });
  return (
    <div className="space-y-4">
      {canWrite && !adding && <div className="max-w-56"><Button variant="ghg" onClick={() => start()}>Add a survey</Button></div>}
      {adding && (
        <Card title={editing ? "Edit the survey" : "Add a survey"} hint="Date, type, who did it, the conditions and the instrument are what NUPRC uses to judge how reliable the survey was. Anything you do not know stays empty.">
          <FieldGrid fields={fields} values={v} onChange={(k, val) => setV({ ...v, [k]: val })} idPrefix="sv" />
          {error && <div className="mt-4"><Alert>{error}</Alert></div>}
          <div className="mt-4 flex gap-3">
            <div className="w-40"><Button variant="ghg" loading={busy} loadingLabel="Saving" disabled={!v.facilityId || !v.surveyStart || !v.surveyType} onClick={save}>Save survey</Button></div>
            <div className="w-32"><Button variant="secondary" onClick={() => { setAdding(false); setEditing(null); }}>Cancel</Button></div>
          </div>
        </Card>
      )}
      {data.surveys.length === 0 && !adding && <p className="rounded-lg bg-white p-5 text-base text-gray-700">No survey is recorded for {year} yet.</p>}
      {data.surveys.map((sv) => (
        <SurveyBlock key={sv.id} sv={sv} forms={forms} data={data} canWrite={canWrite} reload={reload} onEdit={() => start(sv)} companyId={companyId} />
      ))}
    </div>
  );
}

function SurveyBlock({ sv, forms, data, canWrite, reload, onEdit, companyId }: { sv: LdarSurvey; forms: LdarForms; data: Data; canWrite: boolean; reload: () => void; onEdit: () => void; companyId: string }) {
  const leaks = data.leaks.filter((l) => l.survey_id === sv.id);
  const obs = data.observations.filter((o) => o.survey_id === sv.id);
  const { busy, error, run } = useRun();
  const [leakEdit, setLeakEdit] = useState<LdarLeak | "new" | null>(null);
  const [obsOpen, setObsOpen] = useState(false);
  const files = data.files.filter((f) => f.survey_id === sv.id && !f.leak_id);
  return (
    <section aria-label={`Survey of ${sv.facility_name}`} className="rounded-lg bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold text-gray-900">{sv.facility_name}: {sv.survey_start === sv.survey_end ? sv.survey_start : `${sv.survey_start} to ${sv.survey_end}`}</h2>
          <p className="text-base text-gray-700">{sv.survey_type === "third_party" ? `Third party${sv.provider ? `, ${sv.provider}` : ""}` : "Internal"}. {sv.detection_method ?? "No method given"}. {sv.technician ? `Technician ${sv.technician}.` : "No technician named."} {sv.leaks === 0 ? "No leaks found." : `${sv.leaks} ${sv.leaks === 1 ? "leak" : "leaks"}.`}</p>
        </div>
        {canWrite && (
          <span className="flex gap-4">
            <button type="button" onClick={onEdit} className="min-h-11 text-sm underline underline-offset-2">Edit survey</button>
            <button type="button" disabled={busy} onClick={() => void run((t) => ldarApi.removeSurvey(t, sv.id), reload)} className="min-h-11 text-sm underline underline-offset-2">Remove survey</button>
          </span>
        )}
      </div>
      {error && <div className="mt-3"><Alert>{error}</Alert></div>}
      <SurveyFiles surveyId={sv.id} files={files} forms={forms} canWrite={canWrite} reload={reload} />
      <h3 className="mt-5 text-base font-semibold text-gray-900">Leaks</h3>
      {leaks.length === 0 && leakEdit === null && <p className="text-base text-gray-700">No leak recorded for this survey.</p>}
      <ul className="divide-y divide-gray-200">
        {leaks.map((l) => (
          <li key={l.id} className="py-3">
            {leakEdit !== null && leakEdit !== "new" && leakEdit.id === l.id ? (
              <LeakEditor sv={sv} leak={l} forms={forms} onDone={() => { setLeakEdit(null); reload(); }} onCancel={() => setLeakEdit(null)} />
            ) : (
              <LeakRow l={l} forms={forms} files={data.files.filter((f) => f.leak_id === l.id)} canWrite={canWrite} onEdit={() => setLeakEdit(l)} reload={reload} companyId={companyId} />
            )}
          </li>
        ))}
      </ul>
      {canWrite && leakEdit === "new" && <LeakEditor sv={sv} leak={null} forms={forms} onDone={() => { setLeakEdit(null); reload(); }} onCancel={() => setLeakEdit(null)} />}
      {canWrite && leakEdit === null && <div className="mt-3 max-w-48"><Button variant="secondary" onClick={() => setLeakEdit("new")}>Add a leak</Button></div>}

      <h3 className="mt-5 text-base font-semibold text-gray-900">Flares and other equipment observations</h3>
      {obs.length === 0 && !obsOpen && <p className="text-base text-gray-700">None recorded. If no malfunctioning flare or abnormal venting was seen, nothing needs to be added.</p>}
      <ul className="divide-y divide-gray-200">
        {obs.map((o) => (
          <li key={o.id} className="flex flex-wrap items-center justify-between gap-3 py-2">
            <p className="min-w-0 break-words text-base text-gray-900">{o.flare_observed ? `Flare: ${forms.lists.flareStatus[o.flare_status ?? ""] ?? "status not given"}. ` : ""}{o.abnormal_equipment ? "Abnormal equipment observed. " : ""}{o.description ?? ""} {o.corrective_action ? `Action: ${o.corrective_action}` : "No corrective action recorded."}</p>
            {canWrite && <button type="button" onClick={() => void run((t) => ldarApi.removeObservation(t, o.id), reload)} className="min-h-11 text-sm underline underline-offset-2">Remove</button>}
          </li>
        ))}
      </ul>
      {canWrite && !obsOpen && <div className="mt-3 max-w-56"><Button variant="secondary" onClick={() => setObsOpen(true)}>Add an observation</Button></div>}
      {obsOpen && <ObservationForm surveyId={sv.id} forms={forms} onDone={() => { setObsOpen(false); reload(); }} onCancel={() => setObsOpen(false)} />}
    </section>
  );
}

function ObservationForm({ surveyId, forms, onDone, onCancel }: { surveyId: string; forms: LdarForms; onDone: () => void; onCancel: () => void }) {
  const [v, setV] = useState<Values>({});
  const { busy, error, run } = useRun();
  const fields: FieldDef[] = [
    { key: "flareObserved", label: "Flare observed?", type: "yesno" },
    { key: "flareStatus", label: "Flare status", type: "select", options: optsFrom(forms.lists.flareStatus) },
    { key: "abnormalEquipment", label: "Abnormal equipment observation (pneumatic devices, tanks, other)?", type: "yesno" },
    { key: "description", label: "What was seen", type: "textarea" },
    { key: "correctiveAction", label: "Corrective or follow-up action", type: "textarea" },
  ];
  return (
    <div className="mt-3 space-y-3 rounded-lg bg-canvas p-4">
      <FieldGrid fields={fields} values={v} onChange={(k, val) => setV({ ...v, [k]: val })} idPrefix={`ob-${surveyId}`} />
      {error && <Alert>{error}</Alert>}
      <div className="flex gap-3">
        <div className="w-44"><Button variant="ghg" loading={busy} loadingLabel="Saving" onClick={() => void run((t) => ldarApi.saveObservation(t, surveyId, v), onDone)}>Save observation</Button></div>
        <div className="w-32"><Button variant="secondary" onClick={onCancel}>Cancel</Button></div>
      </div>
    </div>
  );
}

function leakFields(fm: LdarForms): { group: string; fields: FieldDef[] }[] {
  return [
    {
      group: "The leak",
      fields: [
        { key: "leakRef", label: "Leak ID", type: "text", required: true, hint: "Stays the same from detection to closure." },
        { key: "componentId", label: "Leaking component ID", type: "text" },
        { key: "componentType", label: "Component type", type: "select", options: opts(fm.lists.componentTypeSuggestions) },
        { key: "processArea", label: "Process block or area", type: "select", options: opts(fm.lists.processAreaSuggestions) },
        { key: "serviceType", label: "Component service type", type: "select", options: opts(fm.lists.serviceType) },
        { key: "detectedDate", label: "Detection date", type: "date" },
        { key: "detectedTime", label: "Detection time (like 14:35)", type: "text" },
        { key: "leakSize", label: "Leak size class", type: "select", options: optsFrom(fm.lists.leakSize), hint: "Sets the repair deadline." },
        { key: "cameraDistanceM", label: "Camera distance (m)", type: "number" },
        { key: "flowRate", label: "Leak flow rate", type: "number" },
        { key: "flowRateUnit", label: "Flow rate unit", type: "text" },
        { key: "mediaRef", label: "Picture or video reference", type: "text" },
        { key: "recurring", label: "Recurring leak?", type: "yesno" },
        { key: "previousLeakRef", label: "Previous leak ID", type: "text", hint: "The earlier leak at the same component." },
        { key: "immediateAction", label: "Immediate action", type: "textarea" },
      ],
    },
    {
      group: "Repair, re-survey and closure",
      fields: [
        { key: "repaired", label: "Leak repaired?", type: "yesno" },
        { key: "repairDate", label: "Repair date", type: "date" },
        { key: "repairMethod", label: "Repair method", type: "select", options: opts(fm.lists.repairMethod) },
        { key: "repairConfirmation", label: "Repair confirmation method", type: "select", options: opts(fm.lists.repairConfirmation) },
        { key: "repairEvidenceRef", label: "Repair evidence reference", type: "text" },
        { key: "resurveyRequired", label: "Re-survey required?", type: "yesno" },
        { key: "resurveyDate", label: "Re-survey date", type: "date" },
        { key: "resurveyMethod", label: "Re-survey method or instrument", type: "text" },
        { key: "resurveyResult", label: "Re-survey result", type: "select", options: [{ value: "no_leak", label: "No leak" }, { value: "leak_remains", label: "Leak remains" }] },
        { key: "closed", label: "Leak closed?", type: "yesno" },
        { key: "closureDate", label: "Closure date", type: "date" },
        { key: "rootCause", label: "Root cause and action for a recurring leak", type: "textarea" },
      ],
    },
    {
      group: "Delay of repair",
      fields: [
        { key: "delayed", label: "Repair delayed?", type: "yesno" },
        { key: "delayReason", label: "Reason or safety basis for the delay", type: "select", options: opts(fm.lists.delayReason) },
        { key: "interimMitigation", label: "Interim mitigation", type: "textarea" },
        { key: "plannedAtShutdown", label: "Repair planned at the next shutdown or turnaround?", type: "yesno" },
        { key: "nextTurnaround", label: "Next turnaround date", type: "date" },
        { key: "anticipatedRepair", label: "Anticipated repair date", type: "date" },
      ],
    },
  ];
}

function leakValues(l: LdarLeak | null): Values {
  if (!l) return {};
  return {
    leakRef: l.leak_ref, componentId: s(l.component_id), componentType: s(l.component_type), processArea: s(l.process_area), serviceType: s(l.service_type),
    detectedDate: l.detected_at ? new Date(l.detected_at).toISOString().slice(0, 10) : "", detectedTime: l.detected_at ? new Date(l.detected_at).toISOString().slice(11, 16) : "",
    leakSize: l.leak_size, cameraDistanceM: s(l.camera_distance_m), flowRate: s(l.flow_rate), flowRateUnit: s(l.flow_rate_unit), mediaRef: s(l.media_ref), recurring: yn(l.recurring), previousLeakRef: s(l.previous_leak_ref),
    immediateAction: s(l.immediate_action), repaired: yn(l.repaired), repairDate: s(l.repair_date), repairMethod: s(l.repair_method), repairConfirmation: s(l.repair_confirmation), repairEvidenceRef: s(l.repair_evidence_ref),
    resurveyRequired: yn(l.resurvey_required), resurveyDate: s(l.resurvey_date), resurveyMethod: s(l.resurvey_method), resurveyResult: s(l.resurvey_result), closed: yn(l.closed), closureDate: s(l.closure_date), rootCause: s(l.root_cause),
    delayed: yn(l.delayed), delayReason: s(l.delay_reason), interimMitigation: s(l.interim_mitigation), plannedAtShutdown: yn(l.planned_at_shutdown), nextTurnaround: s(l.next_turnaround), anticipatedRepair: s(l.anticipated_repair),
  };
}

function LeakEditor({ sv, leak, forms, onDone, onCancel }: { sv: LdarSurvey; leak: LdarLeak | null; forms: LdarForms; onDone: () => void; onCancel: () => void }) {
  const [v, setV] = useState<Values>(() => ({ leakSize: "unclassified", ...leakValues(leak) }));
  const { busy, error, run } = useRun();
  const groups = useMemo(() => leakFields(forms), [forms]);
  function save() {
    const { detectedDate, detectedTime, ...rest } = v;
    const body: Values = { ...rest };
    if (detectedDate) body.detectedAt = `${detectedDate}T${/^\d{2}:\d{2}$/.test(detectedTime ?? "") ? detectedTime : "00:00"}:00Z`;
    void run((t) => ldarApi.saveLeak(t, sv.id, body, leak?.id), onDone);
  }
  return (
    <div className="space-y-4 rounded-lg bg-canvas p-4">
      {groups.map((g) => (
        <fieldset key={g.group} className="space-y-3">
          <legend className="mb-2 text-base font-semibold text-gray-900">{g.group}</legend>
          <FieldGrid fields={g.fields} values={v} onChange={(k, val) => setV({ ...v, [k]: val })} idPrefix={`lk-${leak?.id ?? sv.id}`} />
        </fieldset>
      ))}
      {error && <Alert>{error}</Alert>}
      <div className="flex gap-3">
        <div className="w-40"><Button variant="ghg" loading={busy} loadingLabel="Saving" disabled={!v.leakRef?.trim()} onClick={save}>Save leak</Button></div>
        <div className="w-32"><Button variant="secondary" onClick={onCancel}>Cancel</Button></div>
      </div>
    </div>
  );
}

function LeakRow({ l, forms, files, canWrite, onEdit, reload, companyId }: { l: LdarLeak; forms: LdarForms; files: LdarFile[]; canWrite: boolean; onEdit: () => void; reload: () => void; companyId: string }) {
  const { busy, error, run } = useRun();
  void companyId;
  return (
    <div className="space-y-1">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <p className="min-w-0 break-words text-base font-semibold text-gray-900">{l.leak_ref}: {l.component_type ?? "component not stated"}{l.process_area ? `, ${l.process_area}` : ""}. {l.closed ? `Closed ${l.closure_date}.` : l.repaired ? `Repaired ${l.repair_date}, not yet closed.` : l.delayed ? `Delayed repair: ${l.dor_status}.` : "Not repaired."}</p>
        {canWrite && (
          <span className="flex gap-4">
            <button type="button" onClick={onEdit} className="min-h-11 text-sm underline underline-offset-2">Edit {l.leak_ref}</button>
            <button type="button" disabled={busy} onClick={() => void run((t) => ldarApi.removeLeak(t, l.id), reload)} className="min-h-11 text-sm underline underline-offset-2">Remove {l.leak_ref}</button>
          </span>
        )}
      </div>
      <p className="text-sm text-gray-700">
        {forms.lists.leakSize[l.leak_size]}. {l.repair_due ? `Repair due ${l.repair_due}.` : "No repair deadline: set the size class."} {l.repair_overdue ? "Overdue and not on the delayed repair list. " : ""}
        {l.days_to_first_repair !== null ? `First repair after ${l.days_to_first_repair} days. ` : ""}{l.days_to_final_repair !== null ? `Closed after ${l.days_to_final_repair} days. ` : ""}
        {l.resurvey_missing ? `Re-survey was due ${l.resurvey_due}. ` : ""}{l.resurvey_late ? `Re-survey was later than the 15 days allowed. ` : ""}{l.recurring ? `Recurring${l.previous_leak_ref ? `, earlier leak ${l.previous_leak_ref}` : ""}.` : ""}
      </p>
      {error && <Alert>{error}</Alert>}
      <LeakFiles leakId={l.id} files={files} forms={forms} canWrite={canWrite} reload={reload} />
    </div>
  );
}

function AttachBox({ owner, files, forms, canWrite, reload, defaultKind, label }: { owner: { surveyId?: string; leakId?: string }; files: LdarFile[]; forms: LdarForms; canWrite: boolean; reload: () => void; defaultKind: string; label: string }) {
  const [file, setFile] = useState<File | null>(null);
  const [kind, setKind] = useState(defaultKind);
  const [key, setKey] = useState(0);
  const { busy, error, run } = useRun();
  const id = useId();
  return (
    <div className="mt-2 space-y-2">
      {files.length > 0 && (
        <ul className="space-y-1">
          {files.map((f) => (
            <li key={f.id} className="flex flex-wrap items-center gap-3 text-sm text-gray-900">
              <span className="min-w-0 break-words">{f.file_name}</span>
              <span className="text-gray-700">{forms.lists.fileKind[f.kind] ?? f.kind}. {f.scan_status === "clean" ? "Virus checked" : "Not virus checked"}.</span>
              <FileButton path={`/ldar-files/${f.id}`} label="Download" />
              {canWrite && <button type="button" disabled={busy} onClick={() => void run((t) => ldarApi.removeFile(t, f.id), reload)} className="min-h-11 underline underline-offset-2">Remove {f.file_name}</button>}
            </li>
          ))}
        </ul>
      )}
      {canWrite && (
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-56"><SelectField label="Kind of file" name={`${id}-kind`} value={kind} onChange={(e) => setKind(e.target.value)}>{optsFrom(forms.lists.fileKind).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</SelectField></div>
          <input key={key} type="file" aria-label={label} accept=".pdf,.png,.jpg,.jpeg,.xlsx,.docx,.csv,.txt" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="block min-h-11 max-w-xs rounded-lg border border-gray-500 bg-white px-3 py-2 text-sm text-gray-900 file:mr-3 file:rounded-lg file:border-0 file:bg-gray-100 file:px-3 file:py-1 file:font-semibold file:text-gray-900" />
          <div className="w-36"><Button variant="secondary" loading={busy} loadingLabel="Attaching" disabled={!file} onClick={() => file && void run((t) => ldarApi.addFile(t, owner, file, kind, ""), () => { setFile(null); setKey((n) => n + 1); reload(); })}>Attach file</Button></div>
        </div>
      )}
      {error && <Alert>{error}</Alert>}
    </div>
  );
}
const LeakFiles = (p: { leakId: string; files: LdarFile[]; forms: LdarForms; canWrite: boolean; reload: () => void }) => <AttachBox owner={{ leakId: p.leakId }} files={p.files} forms={p.forms} canWrite={p.canWrite} reload={p.reload} defaultKind="ogi_media" label="Attach a photo, video or record to this leak" />;
const SurveyFiles = (p: { surveyId: string; files: LdarFile[]; forms: LdarForms; canWrite: boolean; reload: () => void }) => <AttachBox owner={{ surveyId: p.surveyId }} files={p.files} forms={p.forms} canWrite={p.canWrite} reload={p.reload} defaultKind="raw_survey" label="Attach raw survey records, calibration or competency records to this survey" />;
