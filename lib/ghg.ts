import { ApiFailure } from "./api";

/** Calls to the NUPRC GHG reporting module (/api/v1/ghg). It shares sign-in with the rest of the platform. */
const API = process.env.NEXT_PUBLIC_API_URL ?? "";

/** What the person should see as the name of this product. One place to change it. */
export const GHG_PLATFORM_NAME = "GHG Reporting";

export interface Issue {
  field: string;
  severity: "error" | "warning";
  message: string;
  clause: string;
}

/** A refusal from the server, with the list of problems found in what was entered. */
export class GhgFailure extends ApiFailure {
  constructor(message: string, status: number, public issues: Issue[] = []) {
    super(message, status);
  }
}

async function call<T>(token: string, path: string, init: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API}/ghg${path}`, {
      ...init,
      headers: { Accept: "application/json", "Content-Type": "application/json", Authorization: `Bearer ${token}`, ...init.headers },
    });
  } catch {
    throw new GhgFailure("We could not reach the server. Check your connection and try again.", 0);
  }
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    // empty body
  }
  if (!res.ok) {
    const b = body as { message?: string; issues?: Issue[] } | null;
    throw new GhgFailure(b?.message ?? "Something went wrong. Try again.", res.status, Array.isArray(b?.issues) ? b!.issues : []);
  }
  return body as T;
}

const qs = (o: Record<string, string | number | undefined | null>) => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(o)) if (v !== undefined && v !== null && v !== "") p.set(k, String(v));
  const s = p.toString();
  return s ? `?${s}` : "";
};

// ---------------------------------------------------------------- types

export type GhgRole = "ghg_admin" | "data_entry" | "reviewer" | "approver" | "read_only";
export const GHG_ROLE_LABELS: Record<GhgRole, string> = {
  ghg_admin: "GHG administrator",
  data_entry: "Data entry",
  reviewer: "Reviewer",
  approver: "Approver",
  read_only: "Read-only",
};

export interface GhgAccess {
  isAdmin: boolean;
  roles: { role: GhgRole; companyId: string | null }[];
}
export interface Company {
  id: string;
  name: string;
  abbreviation: string;
  plan: "explore" | "operator" | "enterprise" | "consultant";
  /** False until the administrator has checked the company and its licence details. Filing features wait for it. */
  verified: boolean;
  setup_saved_at: string | null;
  /** The person who set the company up. They invite their colleagues. */
  is_owner: boolean;
}
export interface Facility {
  id: string;
  name: string;
  facility_type: string;
  latitude: number | null;
  longitude: number | null;
  active: boolean;
  field_name: string;
  terrain: string;
  concession: string;
  company_id: string;
  company_name: string;
  company_abbreviation: string;
}
export interface FacilityInput {
  concessionReference: string;
  fieldName: string;
  terrain: string;
  name: string;
  facilityType: string;
  latitude?: string;
  longitude?: string;
}
export interface Source {
  id: string;
  source_category: string;
  equipment_type: string;
  quantity: number | null;
  segment: string | null;
  pollutants: string[];
  quantification_method: string | null;
  uncertainty_pct: number | null;
  uncertainty_rating: string | null;
}
export interface SourceInput {
  sourceCategory: string;
  equipmentType: string;
  quantity?: string;
  segment?: string;
  pollutants?: string[];
  quantificationMethod?: string;
  uncertaintyPct?: string;
  uncertaintyRating?: string;
}
export interface EmissionRow {
  id: string;
  facility_id: string;
  facility_name: string;
  year: number;
  month: number;
  activity: string | null;
  sub_segment: string | null;
  framework_adopted: string | null;
  emission_category: string;
  emission_source: string;
  co2: number | null;
  ch4: number | null;
  n2o: number | null;
  total: number | null;
  total_overridden: boolean;
  total_override_reason: string | null;
  comments: string | null;
  evidence_tag: string | null;
  submission_id: string | null;
}
export interface EmissionInput {
  facilityId: string;
  year: string;
  month: string;
  activity?: string;
  subSegment?: string;
  frameworkAdopted?: string;
  emissionCategory: string;
  emissionSource: string;
  co2?: string;
  ch4?: string;
  n2o?: string;
  total?: string;
  totalOverrideReason?: string;
  comments?: string;
  evidenceTag?: string;
}
export interface ListItem {
  value: string;
  label?: string;
  number?: number;
}
export interface FormDefinition {
  template: { code: string; version: string; title: string };
  part: string;
  fields: { field_id: string; label: string; list_name?: string }[];
  lists: Record<string, ListItem[]>;
}
export interface QuarterSummary {
  year: number;
  quarter: number;
  totalTco2e: number;
  facilities: {
    id: string;
    name: string;
    facility_type: string;
    months_entered: number;
    rows: number;
    total_tco2e: number;
    rows_without_evidence: number;
    rows_incomplete: number;
    status: "not_started" | "in_progress" | "complete";
  }[];
}

// ---------------------------------------------------------------- the quarterly filing

export type SubmissionStatus = "not_started" | "in_progress" | "in_review" | "reviewed" | "ready" | "submitted" | "certificate_received";
export const STATUS_LABELS: Record<SubmissionStatus, string> = {
  not_started: "Not started",
  in_progress: "In progress",
  in_review: "Waiting for review",
  reviewed: "Reviewed, waiting for approval",
  ready: "Approved, ready to send",
  submitted: "Sent to NUPRC",
  certificate_received: "Certificate received",
};
export interface Finding {
  rule: string;
  severity: "block" | "warn";
  facilityId: string | null;
  facility: string | null;
  message: string;
  clause: string;
  waiver?: { reason: string; by: string; on: string };
}
export interface CheckResult {
  rule: string;
  title: string;
  severity: "block" | "warn";
  outcome: "pass" | "fail" | "not_applicable" | "not_run";
  note?: string;
  findings: Finding[];
}
export interface QuarterView {
  status: SubmissionStatus;
  rows: number;
  submission: {
    prepared_by_name: string | null;
    reviewed_by_name: string | null;
    reviewed_on: string | null;
    approved_by_name: string | null;
    approved_on: string | null;
    submitted_on: string | null;
    certificate_reference: string | null;
    returned_reason: string | null;
    returned_on: string | null;
    gwp_assessment_report: string | null;
    gwp_horizon_years: number | null;
  } | null;
  report: { checks: CheckResult[]; openBlockers: number; waived: number; warnings: number };
  snapshots: { version: number; content_hash: string; created_at: string }[];
  can: { requestReview: boolean; review: boolean; approve: boolean; returnForChanges: boolean; waive: boolean; reopen: boolean; markSubmitted: boolean; recordCertificate: boolean };
}
export interface SectionText {
  fieldId: string;
  label: string;
  clause: string;
  text: string;
  updatedAt: string | null;
}
export interface AuditEntry {
  at: string;
  action: string;
  entity_type: string;
  actor_email: string;
  detail: Record<string, unknown>;
}
export interface Person {
  id: string;
  role: GhgRole;
  email: string;
  is_me: boolean;
}
export interface ProductionRow {
  id: string;
  facility_id: string;
  facility_name: string;
  year: number;
  month: number;
  boe: number;
  source_note: string | null;
}
export interface Incident {
  id: string;
  facility_id: string;
  facility_name: string;
  occurred_on: string;
  type: string;
  cause: string | null;
  abatement_action: string | null;
  source_of_alert: string | null;
  status: "open" | "closed";
}
export interface Mitigation {
  id: string;
  facility_id: string | null;
  facility_name: string | null;
  description: string;
  expected: number | null;
  actual: number | null;
  status: "planned" | "in_progress" | "complete" | "abandoned";
}
export interface Verification {
  id: string;
  verifier: string;
  scope: string | null;
  assurance_level: string | null;
  outcome: string | null;
  verified_on: string | null;
}
export interface EvidenceFile {
  id: string;
  scan_status: "clean" | "unscanned";
  emission_record_id: string;
  kind: string;
  file_name: string;
  size_bytes: number | null;
  note: string | null;
  uploaded_at: string;
  month: number;
  emission_category: string;
  emission_source: string;
  facility_name: string;
}
export const EVIDENCE_KINDS: { value: string; label: string }[] = [
  { value: "metered_data", label: "Metered data" },
  { value: "leak_survey", label: "Leak survey" },
  { value: "aerial_survey", label: "Aerial survey" },
  { value: "satellite_check", label: "Satellite check" },
  { value: "gas_balance", label: "Gas balance" },
  { value: "verification_statement", label: "Verification statement" },
  { value: "calibration_record", label: "Calibration record" },
  { value: "lab_report", label: "Lab report" },
  { value: "other", label: "Other" },
];
export interface TrendPoint {
  year: number;
  quarter: number;
  label: string;
  co2: number;
  ch4: number;
  n2o: number;
  total: number;
  rows: number;
  incompleteRows: number;
  boe: number | null;
  intensity: number | null;
  ch4Intensity: number | null;
  intensityNote: string | null;
}
export interface MarsNotification {
  id: string;
  facility_id: string;
  facility_name: string;
  notified_on: string;
  reference: string | null;
  summary: string;
  status: "received" | "investigating" | "responded" | "closed";
  response: string | null;
  responded_on: string | null;
  disclosure_deadline: string;
  priority_tier: string | null;
  detected_on: string | null;
  detected_time_utc: string | null;
  satellite_sensor: string | null;
  latitude: number | null;
  longitude: number | null;
  emission_rate: number | null;
  emission_rate_unit: string | null;
  emission_rate_uncertainty: string | null;
  sector: string | null;
  focal_point: string | null;
  verification_status: string | null;
  operational_context: string | null;
  equipment_tag: string | null;
  measurement_method: string | null;
  release_started_on: string | null;
  release_ended_on: string | null;
  methane_released_t: number | null;
  action_status: string | null;
  repair_description: string | null;
  retasking_requested: boolean;
  potential_source: string | null;
  files: { id: string; file_name: string; size_bytes: number; scan_status: "clean" | "unscanned"; note: string | null }[];
}
export interface TargetProgress {
  id: string;
  description: string;
  baseYear: number;
  targetYear: number;
  reductionPct: number;
  baseTotal: number | null;
  targetTotal: number | null;
  years: { year: number; actual: number | null; expected: number | null; status: "on_track" | "behind" | "incomplete" | "no_data" | "base" }[];
  note: string | null;
}
export type Grain = "month" | "quarter" | "year";
export interface EvidenceOverview {
  rows: number;
  withFile: number;
  tagButNoFile: number;
  nothing: number;
  byTag: Record<string, number>;
  /** Tonnes CO2e by evidence tag. The three-level bar is worked out from this. */
  tonnesByTag: Record<string, number>;
}
export interface ActivityRow {
  id: string;
  emission_source_id: string;
  source_category: string;
  equipment_type: string;
  facility_name: string;
  year: number;
  month: number;
  fuel_use: number | null;
  fuel_use_unit: string | null;
  flare_volume: number | null;
  flare_volume_unit: string | null;
  emission_factor: number | null;
  emission_factor_source: string | null;
  gwp_assessment_report: string | null;
  gwp_horizon_years: number | null;
}
export interface ActivitySource {
  id: string;
  source_category: string;
  equipment_type: string;
  facility_id: string;
  facility_name: string;
}
export interface VersionRow {
  version: number;
  content_hash: string;
  created_at: string;
  approved_by_name: string | null;
  prepared_by: string | null;
  reviewed_by: string | null;
  rows: number;
}
export interface SourceImportReport {
  fileSha256: string;
  rows: { row: number; facility: string | null; category: string | null; equipment: string | null; action: "create" | "update" | "error"; issues: Issue[] }[];
  created: number;
  updated: number;
  errors: number;
  warnings: number;
  unknownFacilities: string[];
  saved: boolean;
}
export interface GhgSettings {
  consistencyThresholdPct: number | null;
  evidencePolicy: "off" | "warn" | "block";
  nextSubmissionDate: string | null;
  defaultPricePerAsset: number | null;
  priceCurrency: "NGN" | "USD";
}
export interface ImportRowResult {
  row: number;
  facility: string | null;
  year: number | null;
  month: number | null;
  category: string | null;
  source: string | null;
  action: "create" | "update" | "error";
  issues: Issue[];
}
export interface ImportReport {
  fileSha256: string;
  rows: ImportRowResult[];
  created: number;
  updated: number;
  errors: number;
  warnings: number;
  unknownFacilities: string[];
  saved: boolean;
}

// ---------------------------------------------------------------- calls

export const ghg = {
  me: (t: string) => call<GhgAccess>(t, "/me"),
  companies: (t: string) => call<Company[]>(t, "/companies"),
  addCompany: (t: string, body: { name: string; abbreviation: string }) => call<Company>(t, "/admin/companies", { method: "POST", body: JSON.stringify(body) }),
  facilities: (t: string, companyId?: string) => call<Facility[]>(t, `/facilities${qs({ companyId })}`),
  addFacility: (t: string, companyId: string, body: FacilityInput) => call<{ id: string }>(t, `/companies/${companyId}/facilities`, { method: "POST", body: JSON.stringify(body) }),
  form: (t: string, name: "appendix-a" | "appendix-c") => call<FormDefinition>(t, `/forms/${name}`),
  summary: (t: string, companyId: string, year: number, quarter: number) => call<QuarterSummary>(t, `/companies/${companyId}/summary${qs({ year, quarter })}`),

  sources: (t: string, facilityId: string) => call<Source[]>(t, `/facilities/${facilityId}/sources`),
  saveSource: (t: string, facilityId: string, body: SourceInput, id?: string) =>
    call<{ source: Source; issues: Issue[] }>(t, `/facilities/${facilityId}/sources${id ? `/${id}` : ""}`, { method: id ? "PUT" : "POST", body: JSON.stringify(body) }),
  removeSource: (t: string, facilityId: string, id: string) => call<{ removed: boolean }>(t, `/facilities/${facilityId}/sources/${id}`, { method: "DELETE" }),

  records: (t: string, f: { facilityId?: string; year?: number; month?: number; quarter?: number }) => call<EmissionRow[]>(t, `/records${qs(f)}`),
  saveRecord: (t: string, body: EmissionInput, id?: string) =>
    call<{ record: EmissionRow; issues: Issue[] }>(t, `/records${id ? `/${id}` : ""}`, { method: id ? "PUT" : "POST", body: JSON.stringify(body) }),
  removeRecord: (t: string, id: string) => call<{ removed: boolean }>(t, `/records/${id}`, { method: "DELETE" }),

  quarter: (t: string, c: string, y: number, q: number) => call<QuarterView>(t, `/companies/${c}/quarters/${y}/${q}`),
  step: (t: string, c: string, y: number, q: number, step: "request-review" | "review" | "return" | "waive" | "approve" | "reopen" | "mark-submitted" | "certificate", body: Record<string, unknown> = {}) =>
    call<{ status: SubmissionStatus }>(t, `/companies/${c}/quarters/${y}/${q}/${step}`, { method: "POST", body: JSON.stringify(body) }),
  sections: (t: string, c: string, y: number, q: number) => call<SectionText[]>(t, `/companies/${c}/quarters/${y}/${q}/sections`),
  saveSection: (t: string, c: string, y: number, q: number, fieldId: string, text: string) =>
    call<{ saved: boolean }>(t, `/companies/${c}/quarters/${y}/${q}/sections/${encodeURIComponent(fieldId)}`, { method: "PUT", body: JSON.stringify({ text }) }),
  audit: (t: string, c: string) => call<AuditEntry[]>(t, `/companies/${c}/audit`),
  people: (t: string, c: string) => call<Person[]>(t, `/companies/${c}/people`),
  grantRole: (t: string, body: { email: string; role: GhgRole; companyId: string }) => call<unknown>(t, "/admin/roles", { method: "POST", body: JSON.stringify(body) }),

  mars: (t: string, c: string) => call<MarsNotification[]>(t, `/companies/${c}/mars`),
  saveMars: (t: string, body: Record<string, string | boolean>, id?: string) => call<unknown>(t, id ? `/mars/${id}` : "/mars", { method: id ? "PUT" : "POST", body: JSON.stringify(body) }),
  targetProgress: (t: string, c: string) => call<TargetProgress[]>(t, `/companies/${c}/target-progress`),
  addTarget: (t: string, c: string, body: Record<string, string>) => call<unknown>(t, `/companies/${c}/targets`, { method: "POST", body: JSON.stringify(body) }),
  removeTarget: (t: string, c: string, id: string) => call<unknown>(t, `/companies/${c}/targets/${id}`, { method: "DELETE" }),
  series: (t: string, c: string, grain: Grain, y: number, q: number) => call<TrendPoint[]>(t, `/companies/${c}/series${qs({ grain, year: y, quarter: q })}`),
  dashboardCards: (t: string, c: string, y: number, q: number) => call<DashboardCards>(t, `/companies/${c}/quarters/${y}/${q}/dashboard-cards`),
  breakdown: (t: string, c: string, y: number, q: number) => call<Breakdown>(t, `/companies/${c}/quarters/${y}/${q}/breakdown`),
  addMarsFile: async (t: string, marsId: string, file: File, note: string) => {
    const form = new FormData();
    form.append("file", file);
    if (note.trim()) form.append("note", note.trim());
    let res: Response;
    try {
      res = await fetch(`${API}/ghg/mars/${marsId}/files`, { method: "POST", headers: { Authorization: `Bearer ${t}`, Accept: "application/json" }, body: form });
    } catch {
      throw new GhgFailure("We could not reach the server. Check your connection and try again.", 0);
    }
    const body = (await res.json().catch(() => null)) as { message?: string } | null;
    if (!res.ok) throw new GhgFailure(body?.message ?? "Something went wrong. Try again.", res.status);
    return body;
  },
  removeMarsFile: (t: string, id: string) => call<unknown>(t, `/mars-files/${id}`, { method: "DELETE" }),
  setEvidenceTags: (t: string, c: string, y: number, q: number, body: { tag: string; emissionCategory?: string; emissionSource?: string; overwrite?: boolean }) => call<{ updated: number }>(t, `/companies/${c}/quarters/${y}/${q}/evidence-tags`, { method: "PUT", body: JSON.stringify(body) }),
  evidenceOverview: (t: string, c: string, y: number, q: number) => call<EvidenceOverview>(t, `/companies/${c}/quarters/${y}/${q}/evidence-overview`),
  activity: (t: string, c: string, y: number, q: number) => call<{ sources: ActivitySource[]; rows: ActivityRow[] }>(t, `/companies/${c}/quarters/${y}/${q}/activity`),
  saveActivity: (t: string, body: Record<string, unknown>) => call<unknown>(t, "/activity", { method: "POST", body: JSON.stringify(body) }),
  removeActivity: (t: string, id: string) => call<unknown>(t, `/activity/${id}`, { method: "DELETE" }),
  versions: (t: string, c: string, y: number, q: number) => call<VersionRow[]>(t, `/companies/${c}/quarters/${y}/${q}/versions`),
  verifyVersion: (t: string, c: string, y: number, q: number, v: number) => call<{ intact: boolean; storedFingerprint: string }>(t, `/companies/${c}/quarters/${y}/${q}/versions/${v}/verify`),
  importSources: async (t: string, c: string, file: File, commit: boolean) => {
    const form = new FormData();
    form.append("commit", String(commit));
    form.append("file", file);
    let res: Response;
    try {
      res = await fetch(`${API}/ghg/companies/${c}/sources-excel`, { method: "POST", headers: { Authorization: `Bearer ${t}`, Accept: "application/json" }, body: form });
    } catch {
      throw new GhgFailure("We could not reach the server. Check your connection and try again.", 0);
    }
    const body = (await res.json().catch(() => null)) as (SourceImportReport & { message?: string; issues?: Issue[] }) | null;
    if (!res.ok) throw new GhgFailure(body?.message ?? "Something went wrong. Try again.", res.status, Array.isArray(body?.issues) ? body!.issues : []);
    return body as SourceImportReport;
  },
  trend: (t: string, c: string, y: number, q: number, quarters = 8) => call<TrendPoint[]>(t, `/companies/${c}/trend${qs({ year: y, quarter: q, quarters })}`),
  production: (t: string, c: string, y: number) => call<ProductionRow[]>(t, `/companies/${c}/production${qs({ year: y })}`),
  saveProduction: (t: string, body: { facilityId: string; year: number; month: number; boe: string; sourceNote?: string }) => call<unknown>(t, "/production", { method: "POST", body: JSON.stringify(body) }),
  incidents: (t: string, c: string, y?: number, q?: number) => call<Incident[]>(t, `/companies/${c}/incidents${qs({ year: y, quarter: q })}`),
  saveIncident: (t: string, body: Record<string, string>, id?: string) => call<unknown>(t, id ? `/incidents/${id}` : "/incidents", { method: id ? "PUT" : "POST", body: JSON.stringify(body) }),
  mitigation: (t: string, c: string) => call<Mitigation[]>(t, `/companies/${c}/mitigation`),
  saveMitigation: (t: string, c: string, body: Record<string, string>, id?: string) => call<unknown>(t, `/companies/${c}/mitigation${id ? `/${id}` : ""}`, { method: id ? "PUT" : "POST", body: JSON.stringify(body) }),
  verifications: (t: string, c: string, y: number, q: number) => call<Verification[]>(t, `/companies/${c}/quarters/${y}/${q}/verifications`),
  saveVerification: (t: string, c: string, y: number, q: number, body: Record<string, string>, id?: string) =>
    call<unknown>(t, `/companies/${c}/quarters/${y}/${q}/verifications${id ? `/${id}` : ""}`, { method: id ? "PUT" : "POST", body: JSON.stringify(body) }),
  removeVerification: (t: string, c: string, y: number, q: number, id: string) => call<unknown>(t, `/companies/${c}/quarters/${y}/${q}/verifications/${id}`, { method: "DELETE" }),
  setBasis: (t: string, c: string, y: number, q: number, body: { report: string; horizon: string }) => call<unknown>(t, `/companies/${c}/quarters/${y}/${q}/basis`, { method: "PUT", body: JSON.stringify(body) }),
  evidence: (t: string, c: string, y: number, q: number) => call<EvidenceFile[]>(t, `/companies/${c}/quarters/${y}/${q}/evidence`),
  removeEvidence: (t: string, id: string) => call<unknown>(t, `/evidence/${id}`, { method: "DELETE" }),
  addEvidence: async (t: string, recordId: string, file: File, kind: string, note: string) => {
    const form = new FormData();
    form.append("kind", kind);
    form.append("note", note);
    form.append("file", file);
    let res: Response;
    try {
      res = await fetch(`${API}/ghg/records/${recordId}/evidence`, { method: "POST", headers: { Authorization: `Bearer ${t}`, Accept: "application/json" }, body: form });
    } catch {
      throw new GhgFailure("We could not reach the server. Check your connection and try again.", 0);
    }
    if (!res.ok) throw new GhgFailure(((await res.json().catch(() => null)) as { message?: string } | null)?.message ?? "Something went wrong. Try again.", res.status);
  },
  /** A file from the server (evidence file, Excel, report). Returns the bytes and the name to save them under. */
  fetchFile: async (t: string, path: string) => {
    let res: Response;
    try {
      res = await fetch(`${API}/ghg${path}`, { headers: { Authorization: `Bearer ${t}` } });
    } catch {
      throw new GhgFailure("We could not reach the server. Check your connection and try again.", 0);
    }
    if (!res.ok) throw new GhgFailure(((await res.json().catch(() => null)) as { message?: string } | null)?.message ?? "Something went wrong. Try again.", res.status);
    return { blob: await res.blob(), name: /filename="([^"]+)"/.exec(res.headers.get("Content-Disposition") ?? "")?.[1] ?? "file" };
  },

  /** NUPRC's own Excel file with the quarter filled in. Returns the bytes and the name to save them under. */
  downloadExcel: async (t: string, c: string, y: number, q: number) => {
    let res: Response;
    try {
      res = await fetch(`${API}/ghg/companies/${c}/quarters/${y}/${q}/excel`, { headers: { Authorization: `Bearer ${t}` } });
    } catch {
      throw new GhgFailure("We could not reach the server. Check your connection and try again.", 0);
    }
    if (!res.ok) {
      let message = "Something went wrong. Try again.";
      try {
        message = ((await res.json()) as { message?: string }).message ?? message;
      } catch {
        // no body
      }
      throw new GhgFailure(message, res.status);
    }
    const name = /filename="([^"]+)"/.exec(res.headers.get("Content-Disposition") ?? "")?.[1] ?? "GHG_Inventory.xlsx";
    return { blob: await res.blob(), name };
  },
  /** Checks a filled Excel (commit false) or saves it (commit true). */
  importExcel: async (t: string, c: string, file: File, commit: boolean) => {
    const form = new FormData();
    form.append("commit", String(commit));
    form.append("file", file);
    let res: Response;
    try {
      res = await fetch(`${API}/ghg/companies/${c}/excel`, { method: "POST", headers: { Authorization: `Bearer ${t}`, Accept: "application/json" }, body: form });
    } catch {
      throw new GhgFailure("We could not reach the server. Check your connection and try again.", 0);
    }
    const body = (await res.json().catch(() => null)) as (ImportReport & { message?: string; issues?: Issue[] }) | null;
    if (!res.ok) throw new GhgFailure(body?.message ?? "Something went wrong. Try again.", res.status, Array.isArray(body?.issues) ? body!.issues : []);
    return body as ImportReport;
  },
};

// ---------------------------------------------------------------- the administrator's end, and invitations

export interface AdminOverview {
  counts: { companies: number; people: number; open_invitations: number; failed_emails: number; skipped_emails: number };
  quartersByStatus: { status: SubmissionStatus; n: number }[];
  waiting: { id: string; company: string; year: number; quarter: number; status: SubmissionStatus; since: string }[];
  system: { registryVersion: string | null; templateFilePresent: boolean; emailConfigured: boolean; virusScannerConfigured: boolean; bootstrapAdminsConfigured: boolean };
}
export interface AdminCompany {
  id: string;
  name: string;
  abbreviation: string;
  facilities: number;
  people: number;
  waiting: number;
  last_activity: string | null;
  plan: PlanKey;
  requested_plan: PlanKey | null;
  extra_facilities: number;
  tax_id: string | null;
  registration_number: string | null;
  verified: boolean;
  subscription: Subscription | null;
}
export interface AdminPerson {
  id: string;
  role: GhgRole;
  company_id: string | null;
  company_name: string | null;
  email: string;
  created_at: string;
}
export interface InvitationRow {
  id: string;
  email: string;
  role: GhgRole;
  company_id: string | null;
  company_name: string | null;
  created_at: string;
  expires_at: string;
  last_sent_at: string | null;
  status: "pending" | "accepted" | "revoked" | "expired";
}
export interface EmailLogRow {
  id: string;
  event: string;
  to_email: string;
  subject: string;
  status: "queued" | "sent" | "failed" | "skipped";
  attempts: number;
  last_error: string | null;
  created_at: string;
  sent_at: string | null;
  company_name: string | null;
}
export interface AuditRow {
  at: string;
  action: string;
  entity_type: string;
  detail: Record<string, unknown>;
  company_name: string | null;
  actor_email: string;
}
export type InvitationLookup = { valid: false; reason: string } | { valid: true; email: string; role: GhgRole; roleLabel: string; companyName: string | null; hasAccount: boolean };

export const adminApi = {
  overview: (t: string) => call<AdminOverview>(t, "/admin/overview"),
  companies: (t: string) => call<AdminCompany[]>(t, "/admin/companies"),
  people: (t: string) => call<AdminPerson[]>(t, "/admin/people"),
  revokeRole: (t: string, id: string) => call<unknown>(t, `/admin/roles/${id}`, { method: "DELETE" }),
  invitations: (t: string) => call<InvitationRow[]>(t, "/admin/invitations"),
  invite: (t: string, body: { email: string; role: GhgRole; companyId?: string }) => call<{ granted: boolean; invited: boolean }>(t, "/admin/invitations", { method: "POST", body: JSON.stringify(body) }),
  resendInvitation: (t: string, id: string) => call<unknown>(t, `/admin/invitations/${id}/resend`, { method: "POST" }),
  revokeInvitation: (t: string, id: string) => call<unknown>(t, `/admin/invitations/${id}`, { method: "DELETE" }),
  emails: (t: string, status?: string) => call<EmailLogRow[]>(t, `/admin/emails${qs({ status })}`),
  resendEmail: (t: string, id: string) => call<unknown>(t, `/admin/emails/${id}/resend`, { method: "POST" }),
  audit: (t: string, companyId?: string) => call<AuditRow[]>(t, `/admin/audit${qs({ companyId })}`),
  settings: (t: string) => call<GhgSettings>(t, "/admin/settings"),
  saveSettings: (t: string, body: { consistencyThresholdPct: string; evidencePolicy: string; nextSubmissionDate: string; defaultPricePerAsset?: string; priceCurrency?: string }) => call<GhgSettings>(t, "/admin/settings", { method: "PUT", body: JSON.stringify(body) }),
  accept: (t: string, token: string) => call<{ role: GhgRole; companyName: string | null }>(t, "/invitations/accept", { method: "POST", body: JSON.stringify({ token }) }),
  /** Public: what an invitation link is for. No sign-in needed. */
  lookup: async (token: string): Promise<InvitationLookup> => {
    try {
      const res = await fetch(`${API}/ghg/invitations/lookup${qs({ token })}`, { headers: { Accept: "application/json" } });
      return (await res.json()) as InvitationLookup;
    } catch {
      return { valid: false, reason: "We could not reach the server. Check your connection and try again." };
    }
  },
};

export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export const fmt = (n: number | null | undefined, digits = 3) => (n === null || n === undefined ? "Not entered" : n.toLocaleString("en-GB", { maximumFractionDigits: digits }));

export interface AccessRequest {
  id: string;
  company_name: string;
  job_role: string;
  status: "pending" | "approved" | "rejected";
  decision_note: string | null;
  created_at: string;
  decided_at: string | null;
}
export interface RegistryReport {
  checkedAt: string;
  cac: { available: boolean; found?: boolean; name?: string; status?: string; rcNumber?: string; nameMatches?: boolean; error?: string };
  tin: { available: boolean; found?: boolean; taxId?: string; matches?: boolean; error?: string };
  directory: { name: string; licence: string | null }[];
  notes: string[];
}
export interface ManualRegistryCheck {
  source: string;
  checkedAt: string;
  nameShown: string;
  rcShown: string;
  status: string | null;
  note: string | null;
  nameMatches: boolean;
  rcMatches: boolean;
}
export interface AccessRequestRow extends AccessRequest {
  plan: PlanKey | null;
  tax_id: string | null;
  registry_check: RegistryReport | null;
  registry_checked_at: string | null;
  registry_manual: ManualRegistryCheck | null;
  email: string;
  full_name: string | null;
  licence_type: string | null;
  licence_number: string | null;
  registration_number: string | null;
  company_id: string | null;
}
export const JOB_ROLE_LABELS: Record<string, string> = { compliance_hse: "Compliance or HSE", operations: "Operations", consultant: "Consultant", executive: "Executive", other: "Other" };

export const requestApi = {
  mine: (t: string) => call<{ request: AccessRequest | null }>(t, "/access-requests/mine"),
  submit: (t: string, body: { companyName: string; jobRole: string; licenceType?: string; licenceNumber?: string; registrationNumber: string; taxId: string; acceptedTerms: boolean }) =>
    call<{ id: string; companyId: string }>(t, "/access-requests", { method: "POST", body: JSON.stringify(body) }),
  list: (t: string, status?: string) => call<AccessRequestRow[]>(t, `/admin/access-requests${qs({ status })}`),
  decide: (t: string, id: string, body: { approve: boolean; note?: string; plan?: string }) => call<{ status: string }>(t, `/admin/access-requests/${id}/decision`, { method: "POST", body: JSON.stringify(body) }),
};

export type PlanKey = "explore" | "operator" | "enterprise" | "consultant";
export const PLAN_LABELS: Record<PlanKey, string> = { explore: "Explore", operator: "Operator", enterprise: "Enterprise", consultant: "Consultant" };
export interface CompanySetup {
  company: {
    id: string;
    name: string;
    abbreviation: string;
    company_type: string | null;
    registration_number: string | null;
    tax_id: string | null;
    registry_checked_at: string | null;
    reporting_boundary: string | null;
    current_method: string | null;
    reports_today: string | null;
    main_need: string | null;
    expected_facilities: number | null;
    expected_users: number | null;
    plan: PlanKey;
    extra_facilities: number;
    requested_plan: PlanKey | null;
    setup_saved_at: string | null;
    is_owner: boolean;
    reminders_enabled: boolean;
  };
  licences: { id: string; kind: string; number: string; interest: string }[];
  subscription: Subscription | null;
  plan: { key: PlanKey; label: string; facilityLimit: number | null; userLimit: number | null; features: string[]; used: { facilities: number; users: number } };
}
export interface FacilityImportReport {
  fileSha256: string;
  rows: { row: number; name: string | null; action: "create" | "exists" | "error"; issues: Issue[] }[];
  created: number;
  existing: number;
  errors: number;
  saved: boolean;
}
export const setupApi = {
  get: (t: string, c: string) => call<CompanySetup>(t, `/companies/${c}/setup`),
  save: (t: string, c: string, body: Record<string, string>) => call<CompanySetup>(t, `/companies/${c}/setup`, { method: "PUT", body: JSON.stringify(body) }),
  addLicence: (t: string, c: string, body: { kind: string; number: string; interest: string }) => call<{ id: string }>(t, `/companies/${c}/licences`, { method: "POST", body: JSON.stringify(body) }),
  removeLicence: (t: string, c: string, id: string) => call<unknown>(t, `/companies/${c}/licences/${id}`, { method: "DELETE" }),
  requestPlan: (t: string, c: string, plan: PlanKey) => call<unknown>(t, `/companies/${c}/plan-request`, { method: "POST", body: JSON.stringify({ plan }) }),
  setPlan: (t: string, c: string, body: { plan: PlanKey; extraFacilities?: number }) => call<unknown>(t, `/admin/companies/${c}/plan`, { method: "PUT", body: JSON.stringify(body) }),
  importFacilities: async (t: string, c: string, file: File, commit: boolean) => {
    const form = new FormData();
    form.append("commit", String(commit));
    form.append("file", file);
    let res: Response;
    try {
      res = await fetch(`${API}/ghg/companies/${c}/facilities-excel`, { method: "POST", headers: { Authorization: `Bearer ${t}`, Accept: "application/json" }, body: form });
    } catch {
      throw new GhgFailure("We could not reach the server. Check your connection and try again.", 0);
    }
    const body = (await res.json().catch(() => null)) as (FacilityImportReport & { message?: string; issues?: Issue[] }) | null;
    if (!res.ok) throw new GhgFailure(body?.message ?? "Something went wrong. Try again.", res.status, Array.isArray(body?.issues) ? body!.issues : []);
    return body as FacilityImportReport;
  },
};

export const teamApi = {
  invitations: (t: string, c: string) => call<InvitationRow[]>(t, `/companies/${c}/invitations`),
  invite: (t: string, c: string, body: { email: string; role: GhgRole }) => call<{ granted: boolean; invited: boolean }>(t, `/companies/${c}/invitations`, { method: "POST", body: JSON.stringify(body) }),
  resend: (t: string, id: string) => call<unknown>(t, `/invitations/${id}/resend`, { method: "POST" }),
  revoke: (t: string, id: string) => call<unknown>(t, `/invitations/${id}`, { method: "DELETE" }),
};

export interface DashboardCards {
  dataComplete: { rows: number; filled: number; total: number; pct: number | null };
  methodology: { byFramework: { framework: string; tonnes: number; rows: number }[]; lowestTier: number | null; tier3Plan: "added" | "missing" | "not_needed" | "unknown" };
  nextSubmission: string | null;
  nextSubmissionInfo: { daysLeft: number; year: number; quarter: number; approved: boolean } | null;
}
export interface Breakdown {
  byFacility: { name: string; total: number; incomplete: number }[];
  byCategory: { name: string; total: number; incomplete: number }[];
  bySource: { name: string; total: number; incomplete: number }[];
}

export interface Subscription {
  id: string;
  assets: number;
  price_per_asset: number;
  currency: "NGN" | "USD";
  starts_on: string;
  ends_on: string;
  annual_total: number;
  days_left: number;
}
export type RuleMode = "block" | "warn" | "accept";
export interface RuleRow {
  code: string;
  title: string;
  source_clause: string;
  template_severity: "block" | "warn";
  mode: RuleMode | null;
}
export const controlApi = {
  setSubscription: (t: string, c: string, body: { assets: number; pricePerAsset: string; currency: string; startsOn: string }) => call<unknown>(t, `/admin/companies/${c}/subscription`, { method: "PUT", body: JSON.stringify(body) }),
  rules: (t: string) => call<RuleRow[]>(t, "/admin/rules"),
  saveRules: (t: string, modes: Record<string, RuleMode | null>) => call<RuleRow[]>(t, "/admin/rules", { method: "PUT", body: JSON.stringify({ modes }) }),
  registryManual: (t: string, c: string, body: { nameShown: string; rcShown: string; status?: string; note?: string }) => call<ManualRegistryCheck>(t, `/admin/companies/${c}/registry-manual`, { method: "POST", body: JSON.stringify(body) }),
  registryCheck: (t: string, c: string) => call<RegistryReport>(t, `/admin/companies/${c}/registry-check`, { method: "POST" }),
  directory: (t: string) => call<{ entries: number; withCompanyName: number; lastFetched: string | null; sample: { company_name: string; licence_kind: string | null; licence_number: string | null }[] }>(t, "/admin/directory"),
  importDirectory: (t: string, csv: string) => call<{ added: number }>(t, "/admin/directory/import", { method: "POST", body: JSON.stringify({ csv }) }),
  refreshDirectory: (t: string) => call<{ read: number; added: number; withCompanyName: number }>(t, "/admin/directory/refresh", { method: "POST" }),
};

// ---------------------------------------------------------------------------------------------- leak detection and repair
export interface EquipField { key: string; col: string; label: string; type: "text" | "number" | "yesno" | "status"; section: string }
export interface LdarForms {
  lists: {
    surveyType: Record<string, string>;
    detectionMethod: string[];
    conditions: string[];
    facilityStatus: string[];
    serviceType: string[];
    repairMethod: string[];
    repairConfirmation: string[];
    delayReason: string[];
    flareStatus: Record<string, string>;
    leakSize: Record<string, string>;
    componentTypeSuggestions: string[];
    processAreaSuggestions: string[];
    fileKind: Record<string, string>;
  };
  equipmentFields: EquipField[];
}
export interface LdarSurvey {
  id: string; facility_id: string; facility_name: string; year: number; survey_start: string; survey_end: string; coverage: string | null; duration_hr: number | null;
  survey_type: "internal" | "third_party"; provider: string | null; technician: string | null; training_ref: string | null; ambient_temp_c: number | null; pressure_kpa: number | null;
  wind_speed_ms: number | null; conditions: string | null; max_distance_m: number | null; detection_method: string | null; instrument_make: string | null; instrument_model: string | null;
  instrument_serial: string | null; daily_verification: boolean | null; calibration_ref: string | null; limitations: string | null; deviation: string | null; leaks: number;
}
export interface LdarLeak {
  id: string; survey_id: string; leak_ref: string; facility_id: string; facility_name: string; facility_type: string; year: number;
  component_id: string | null; component_type: string | null; process_area: string | null; service_type: string | null; detected_at: string | null; detected_on: string | null;
  camera_distance_m: number | null; recurring: boolean; previous_leak_ref: string | null; media_ref: string | null; flow_rate: number | null; flow_rate_unit: string | null; immediate_action: string | null;
  leak_size: string; repaired: boolean; repair_date: string | null; repair_method: string | null; repair_confirmation: string | null; repair_evidence_ref: string | null;
  resurvey_required: boolean | null; resurvey_date: string | null; resurvey_method: string | null; resurvey_result: string | null; closed: boolean; closure_date: string | null; root_cause: string | null;
  delayed: boolean; delay_reason: string | null; interim_mitigation: string | null; planned_at_shutdown: boolean | null; next_turnaround: string | null; anticipated_repair: string | null;
  repair_due: string | null; repair_overdue: boolean; same_day_repair: boolean; days_to_first_repair: number | null; days_to_final_repair: number | null; dor_status: string | null;
  resurvey_due: string | null; resurvey_late: boolean; resurvey_missing: boolean;
}
export interface LdarObservation { id: string; survey_id: string; facility_name: string; survey_start: string; flare_observed: boolean; flare_status: string | null; abnormal_equipment: boolean; description: string | null; corrective_action: string | null }
export interface LdarAction { id: string; description: string; responsible: string | null; target_date: string | null; status: "open" | "done"; done_on: string | null }
export interface LdarFile { id: string; survey_id: string | null; leak_id: string | null; kind: string; file_name: string; size_bytes: number; scan_status: "clean" | "unscanned"; note: string | null; uploaded_at: string }
export interface LdarFinding { rule: string; severity: "warn"; message: string; clause: string; facility?: string }
export interface LdarOverview {
  year: number;
  totals: { facilitiesOperated: number; facilitiesInspected: number; surveys: number; leaks: number; leaksByComponent: Record<string, number>; leaksByFacilityType: Record<string, number>; repaired: number; recurring: number; onDelayedRepairList: number; overdueDor: number; flareNotation: { facility: string; status: string }[] };
  kpis: { repairCompletionRate: number | null; closureRate: number | null; recurringLeakRate: number | null; sameDayRepairRate: number | null; openDorRate: number | null };
  findings: LdarFinding[];
  report: { status: "draft" | "certified"; certified_name?: string; certified_at?: string; fingerprint?: string };
}
type Body = Record<string, string | boolean | number | null | undefined>;
const send = (method: string, body?: Body) => ({ method, ...(body ? { body: JSON.stringify(body) } : {}) });
export const ldarApi = {
  forms: (t: string) => call<LdarForms>(t, "/ldar/forms"),
  overview: (t: string, c: string, y: number) => call<LdarOverview>(t, `/companies/${c}/ldar/${y}/overview`),
  surveys: (t: string, c: string, y: number) => call<LdarSurvey[]>(t, `/companies/${c}/ldar/${y}/surveys`),
  saveSurvey: (t: string, body: Body, id?: string) => call<{ id: string }>(t, id ? `/ldar/surveys/${id}` : "/ldar/surveys", send(id ? "PUT" : "POST", body)),
  removeSurvey: (t: string, id: string) => call<unknown>(t, `/ldar/surveys/${id}`, { method: "DELETE" }),
  leaks: (t: string, c: string, y: number) => call<LdarLeak[]>(t, `/companies/${c}/ldar/${y}/leaks`),
  saveLeak: (t: string, surveyId: string, body: Body, id?: string) => call<{ id: string }>(t, id ? `/ldar/surveys/${surveyId}/leaks/${id}` : `/ldar/surveys/${surveyId}/leaks`, send(id ? "PUT" : "POST", body)),
  removeLeak: (t: string, id: string) => call<unknown>(t, `/ldar/leaks/${id}`, { method: "DELETE" }),
  observations: (t: string, c: string, y: number) => call<LdarObservation[]>(t, `/companies/${c}/ldar/${y}/observations`),
  saveObservation: (t: string, surveyId: string, body: Body, id?: string) => call<{ id: string }>(t, id ? `/ldar/surveys/${surveyId}/observations/${id}` : `/ldar/surveys/${surveyId}/observations`, send(id ? "PUT" : "POST", body)),
  removeObservation: (t: string, id: string) => call<unknown>(t, `/ldar/observations/${id}`, { method: "DELETE" }),
  equipment: (t: string, f: string, y: number) => call<{ facilityId: string; facilityName: string; year: number; data: Record<string, string | number> }>(t, `/facilities/${f}/ldar/${y}/equipment`),
  saveEquipment: (t: string, f: string, y: number, body: Body) => call<unknown>(t, `/facilities/${f}/ldar/${y}/equipment`, send("PUT", body)),
  actions: (t: string, c: string, y: number) => call<LdarAction[]>(t, `/companies/${c}/ldar/${y}/actions`),
  saveAction: (t: string, c: string, y: number, body: Body, id?: string) => call<{ id: string }>(t, id ? `/companies/${c}/ldar/${y}/actions/${id}` : `/companies/${c}/ldar/${y}/actions`, send(id ? "PUT" : "POST", body)),
  removeAction: (t: string, c: string, y: number, id: string) => call<unknown>(t, `/companies/${c}/ldar/${y}/actions/${id}`, { method: "DELETE" }),
  files: (t: string, c: string, y: number) => call<LdarFile[]>(t, `/companies/${c}/ldar/${y}/files`),
  addFile: async (t: string, owner: { surveyId?: string; leakId?: string; companyId?: string; year?: number }, file: File, kind: string, note: string) => {
    const form = new FormData();
    form.append("file", file);
    form.append("kind", kind);
    if (note.trim()) form.append("note", note.trim());
    for (const [k, v] of Object.entries(owner)) if (v !== undefined) form.append(k, String(v));
    let res: Response;
    try {
      res = await fetch(`${API}/ghg/ldar/files`, { method: "POST", headers: { Authorization: `Bearer ${t}`, Accept: "application/json" }, body: form });
    } catch {
      throw new GhgFailure("We could not reach the server. Check your connection and try again.", 0);
    }
    const body = (await res.json().catch(() => null)) as { message?: string } | null;
    if (!res.ok) throw new GhgFailure(body?.message ?? "Something went wrong. Try again.", res.status);
    return body;
  },
  removeFile: (t: string, id: string) => call<unknown>(t, `/ldar-files/${id}`, { method: "DELETE" }),
  certify: (t: string, c: string, y: number, name: string) => call<{ fingerprint: string }>(t, `/companies/${c}/ldar/${y}/certify`, send("POST", { name })),
  reopen: (t: string, c: string, y: number, reason: string) => call<unknown>(t, `/companies/${c}/ldar/${y}/reopen`, send("POST", { reason })),
};

// ---------------------------------------------------------------------------------------------- emissions management plan
export interface GmpItemField { key: string; label: string; type: "text" | "number" | "year" | "select" | "textarea"; options?: string[]; required?: boolean }
export interface GmpSectionDef { key: string; title: string; asks: string[] }
export interface GmpPlan { id: string; plan_year: number; horizon_years: number; baseline_year: number | null; threshold_pct: number; stage: string; status: "draft" | "approved"; approved_name: string | null; approved_at: string | null; fingerprint: string | null }
export interface GmpItem { id: string; kind: "scope" | "risk" | "goal" | "project" | "role"; data: Record<string, string | number> }
export interface GmpDerived {
  inventoryByYear: { year: number; total: number; rows: number; incomplete: number; lowestTier: number | null }[];
  hotspots: { source: string; total: number; share: number | null; cumulative: number | null; priority: boolean; incomplete: number }[];
  equipment: { facility: string; facility_type: string; terrain: string; source_category: string; equipment_type: string; quantity: number | null; quantification_method: string | null; uncertainty_pct: number | null; uncertainty_rating: string | null }[];
}
export interface GmpView {
  plan: GmpPlan | null;
  sectionDefs: GmpSectionDef[];
  itemFields: Record<string, GmpItemField[]>;
  sections?: Record<string, string>;
  items?: GmpItem[];
  derived?: GmpDerived;
  findings?: { rule: string; message: string; clause: string }[];
}
export const gmpApi = {
  get: (t: string, c: string, y: number) => call<GmpView>(t, `/companies/${c}/gmp/${y}`),
  settings: (t: string, c: string, y: number, body: Record<string, string>) => call<unknown>(t, `/companies/${c}/gmp/${y}`, { method: "PUT", body: JSON.stringify(body) }),
  saveSection: (t: string, c: string, y: number, key: string, body: string) => call<unknown>(t, `/companies/${c}/gmp/${y}/sections/${key}`, { method: "PUT", body: JSON.stringify({ body }) }),
  saveItem: (t: string, c: string, y: number, kind: string, body: Record<string, string>, id?: string) => call<unknown>(t, id ? `/companies/${c}/gmp/${y}/items/${kind}/${id}` : `/companies/${c}/gmp/${y}/items/${kind}`, { method: id ? "PUT" : "POST", body: JSON.stringify(body) }),
  removeItem: (t: string, c: string, y: number, id: string) => call<unknown>(t, `/companies/${c}/gmp/${y}/items/${id}`, { method: "DELETE" }),
  approve: (t: string, c: string, y: number, name: string) => call<unknown>(t, `/companies/${c}/gmp/${y}/approve`, { method: "POST", body: JSON.stringify({ name }) }),
  reopen: (t: string, c: string, y: number, reason: string) => call<unknown>(t, `/companies/${c}/gmp/${y}/reopen`, { method: "POST", body: JSON.stringify({ reason }) }),
};

// ---------------------------------------------------------------------------------------------- benchmarking
export interface BenchQuarter {
  label: string; total: number; rows: number; incompleteRows: number; intensity: number | null;
  sameQuarterLastYear: { label: string; total: number; intensity: number | null } | null;
  change: number | null; changePct: number | null; intensityChangePct: number | null; note: string | null;
}
export interface BenchYear { year: number; total: number; monthsWithData: number; intensity: number | null; change: number | null; changePct: number | null; note: string | null }
export interface BenchFacility { id: string; name: string; monthsWithData: number; total: number; previousTotal: number | null; changePct: number | null; intensity: number | null; incompleteRows: number; note: string | null; share: number | null }
export interface OwnBenchmark { year: number; quarter: number; quarters: BenchQuarter[]; years: BenchYear[]; facilities: BenchFacility[] }
export type PeerBenchmark = { optIn: boolean; optInAt: string | null; minPeers: number; basisNote: string } & (
  | { available: false; reason: string; own?: number | null }
  | { available: true; quarter: string; peers: number; own: number; ownCh4: number | null; median: number; p25: number; p75: number; ch4Median: number | null; position: "lower_quarter" | "middle_half" | "upper_quarter" }
);
export const benchmarkApi = {
  own: (t: string, c: string, y: number, q: number) => call<OwnBenchmark>(t, `/companies/${c}/benchmark${qs({ year: y, quarter: q })}`),
  peers: (t: string, c: string, y: number, q: number) => call<PeerBenchmark>(t, `/companies/${c}/benchmark/peers${qs({ year: y, quarter: q })}`),
  consent: (t: string, c: string, optIn: boolean) => call<{ optIn: boolean }>(t, `/companies/${c}/benchmark/consent`, { method: "PUT", body: JSON.stringify({ optIn }) }),
};

// ---------------------------------------------------------------------------------------------- instrument intake
export type InstrumentKind = "flare_meter" | "fuel_meter" | "leak_survey";
export const INSTRUMENT_KIND_LABELS: Record<InstrumentKind, string> = { flare_meter: "Flare gas meter", fuel_meter: "Fuel gas meter", leak_survey: "Leak survey log" };
export const METER_UNIT_LABELS: Record<string, string> = { m3: "cubic metres", thousand_m3: "thousand cubic metres", scf: "standard cubic feet", thousand_scf: "thousand standard cubic feet", mmscf: "million standard cubic feet" };
export interface InstrumentProfile {
  id: string; name: string; kind: InstrumentKind; facility_id: string | null; facility_name: string | null; emission_source_id: string | null;
  source_category: string | null; equipment_type: string | null; mode: "volume" | "totalizer" | null; unit: string | null; date_format: "iso" | "dmy";
  mapping: Record<string, string>; last_import: string | null;
}
export interface InstrumentMonth {
  year: number; month: number; total: number; readings: number; days: number; daysInMonth: number; coverage: number; largestGapHours: number | null; resets: number;
  existing: number | null; action: "save" | "partial" | "blocked"; warnings: string[];
}
export interface InstrumentLeakRow { row: number; leakRef: string; leakSize: string; ppm: number | null; action: "add" | "skip" | "error"; message: string | null }
export interface IntakeReport {
  instrument: string; kind: InstrumentKind; fileSha256: string; alreadyImported: string | null; rowsRead: number; rowsUsed: number;
  rowErrors: { row: number; message: string }[]; rowErrorCount: number; months?: InstrumentMonth[]; leaks?: InstrumentLeakRow[]; saved: boolean; savedCount: number;
}
export interface InstrumentImportRow { id: string; instrument: string; kind: InstrumentKind; file_name: string; file_sha256: string; rows_read: number; rows_used: number; created_at: string }
export const instrumentApi = {
  list: (t: string, c: string) => call<InstrumentProfile[]>(t, `/companies/${c}/instruments`),
  save: (t: string, c: string, body: Record<string, unknown>, id?: string) => call<{ id: string }>(t, id ? `/companies/${c}/instruments/${id}` : `/companies/${c}/instruments`, { method: id ? "PUT" : "POST", body: JSON.stringify(body) }),
  remove: (t: string, c: string, id: string) => call<unknown>(t, `/companies/${c}/instruments/${id}`, { method: "DELETE" }),
  imports: (t: string, c: string) => call<InstrumentImportRow[]>(t, `/companies/${c}/instrument-imports`),
  /** Checks a file (commit false) or saves it (commit true). */
  upload: async (t: string, c: string, id: string, file: File, o: { commit: boolean; acceptPartial?: boolean; surveyId?: string }) => {
    const form = new FormData();
    form.append("commit", String(o.commit));
    form.append("acceptPartial", String(!!o.acceptPartial));
    if (o.surveyId) form.append("surveyId", o.surveyId);
    form.append("file", file);
    let res: Response;
    try {
      res = await fetch(`${API}/ghg/companies/${c}/instruments/${id}/import`, { method: "POST", headers: { Authorization: `Bearer ${t}`, Accept: "application/json" }, body: form });
    } catch {
      throw new GhgFailure("We could not reach the server. Check your connection and try again.", 0);
    }
    const body = (await res.json().catch(() => null)) as (IntakeReport & { message?: string; issues?: Issue[] }) | null;
    if (!res.ok) throw new GhgFailure(body?.message ?? "Something went wrong. Try again.", res.status, Array.isArray(body?.issues) ? body!.issues : []);
    return body as IntakeReport;
  },
};

// ---------------------------------------------------------------------------------------------- plans, prices and subscribing
export type Currency = "NGN" | "USD";
export const CURRENCY_LABELS: Record<Currency, string> = { NGN: "Naira (NGN)", USD: "US dollars (USD)" };
export interface PriceSet { base: number | null; perUnit: number | null }
export interface PlanCatalogueRow {
  key: PlanKey; label: string; tagline: string; points: string[]; maxFacilities: number | null; maxUsers: number | null; features: string[];
  unitLabel: "asset" | "client company" | null; prices: Partial<Record<Currency, PriceSet>>; purchasable: boolean; sortOrder: number;
}
export interface FeatureDef { key: string; label: string }
export interface BillingInfo { paymentInstructions: string; provider: "paystack" | "manual" }
export interface PlansResponse { plans: PlanCatalogueRow[]; features: FeatureDef[]; billing: BillingInfo }
export interface OrderRow {
  id: string; reference: string; plan: PlanKey; units: number; currency: Currency; baseFee: number; unitPrice: number; amount: number;
  status: "pending" | "paid" | "cancelled"; method: "paystack" | "manual"; authorizationUrl: string | null; createdAt: string; paidAt: string | null;
  note: string | null; companyName?: string; companyId?: string;
}
export const money = (n: number, currency: Currency) => new Intl.NumberFormat("en-NG", { style: "currency", currency, maximumFractionDigits: 2 }).format(n);
export const billingApi = {
  plans: (t: string) => call<PlansResponse>(t, "/plans"),
  savePlan: (t: string, key: PlanKey, body: Record<string, unknown>) => call<PlanCatalogueRow>(t, `/admin/plans/${key}`, { method: "PUT", body: JSON.stringify(body) }),
  saveBilling: (t: string, paymentInstructions: string) => call<BillingInfo>(t, "/admin/billing", { method: "PUT", body: JSON.stringify({ paymentInstructions }) }),
  pending: (t: string) => call<OrderRow[]>(t, "/admin/orders"),
  confirm: (t: string, id: string, note?: string) => call<OrderRow>(t, `/admin/orders/${id}/confirm`, { method: "POST", body: JSON.stringify({ note }) }),
  orders: (t: string, c: string) => call<OrderRow[]>(t, `/companies/${c}/orders`),
  order: (t: string, c: string, body: { plan: PlanKey; units?: number; currency: Currency; email?: string }) => call<OrderRow>(t, `/companies/${c}/orders`, { method: "POST", body: JSON.stringify(body) }),
  verify: (t: string, c: string, idOrReference: string) => call<OrderRow>(t, `/companies/${c}/orders/${encodeURIComponent(idOrReference)}/verify`, { method: "POST" }),
  cancel: (t: string, c: string, id: string) => call<unknown>(t, `/companies/${c}/orders/${id}`, { method: "DELETE" }),
};

// ---------------------------------------------------------------------------------------------- deadline reminders
export interface ReminderPreview {
  settings: { enabled: boolean; daysBefore: number[] };
  plan: { enabled: boolean; deadline: string | null; daysLeft: number | null; year: number | null; quarter: number | null; offset: number | null; eligibleOffsets: number[]; reason: string | null };
  companies: { id: string; name: string; verified: boolean; status: string | null; result: "not_verified" | "already_approved" | "already_sent" | "will_remind" | "nobody" | "opted_out" }[];
  log: { deadline: string; days_before: number; year: number; quarter: number; recipients: number; sent: boolean; created_at: string; company: string }[];
}
export const reminderApi = {
  preview: (t: string) => call<ReminderPreview>(t, "/admin/reminders"),
  save: (t: string, body: { enabled: boolean; daysBefore: string }) => call<unknown>(t, "/admin/reminders", { method: "PUT", body: JSON.stringify(body) }),
  run: (t: string) => call<{ sent: number; companies: number }>(t, "/admin/reminders/run", { method: "POST" }),
  company: (t: string, c: string, enabled: boolean) => call<{ enabled: boolean }>(t, `/companies/${c}/reminders`, { method: "PUT", body: JSON.stringify({ enabled }) }),
};

// ---------------------------------------------------------------------------------------------- portfolio (staff)
export interface PortfolioRow {
  id: string; name: string; abbreviation: string; plan: PlanKey; verified: boolean; facilities: number; people: number;
  subscription: { assets: number; planKey: string | null; endsOn: string; daysLeft: number } | null;
  status: string; statusSince: string | null; rowsEntered: number; incompleteRows: number; total: number | null; intensity: number | null;
  sameQuarterLastYear: number | null; changePct: number | null; evidenceFiles: number; checksFailing: number; findings: number; lastActivity: string | null;
}
export interface Portfolio {
  year: number; quarter: number;
  summary: { companies: number; verified: number; byPlan: Record<string, number>; byStatus: Record<string, number>; approved: number; facilities: number; total: number; companiesCounted: number; companiesLeftOut: number; note: string };
  attention: { kind: string; company: string | null; text: string }[];
  companies: PortfolioRow[];
}
export const portfolioApi = {
  get: (t: string, y: number, q: number) => call<Portfolio>(t, `/admin/portfolio${qs({ year: y, quarter: q })}`),
};

// ---------------------------------------------------------------------------------------------- notifications
export interface NotificationRow { id: string; kind: string; title: string; body: string; path: string | null; created_at: string; read: boolean; company: string | null }
export const notificationApi = {
  list: (t: string) => call<{ items: NotificationRow[]; unread: number }>(t, "/notifications"),
  count: (t: string) => call<{ unread: number }>(t, "/notifications/count"),
  read: (t: string, body: { ids?: string[]; all?: boolean }) => call<{ unread: number }>(t, "/notifications/read", { method: "POST", body: JSON.stringify(body) }),
};

// ---------------------------------------------------------------------------------------------- production import
export interface ProductionImportRow { row: number; facility: string | null; year: number | null; month: number | null; boe: number | null; action: "create" | "update" | "error"; message: string | null }
export interface ProductionImportReport { fileSha256: string; rows: ProductionImportRow[]; created: number; updated: number; errors: number; saved: boolean }
export const productionImportApi = {
  /** Checks a CSV or Excel file (commit false) or saves it (commit true). */
  upload: async (t: string, c: string, file: File, commit: boolean) => {
    const form = new FormData();
    form.append("commit", String(commit));
    form.append("file", file);
    let res: Response;
    try {
      res = await fetch(`${API}/ghg/companies/${c}/production-import`, { method: "POST", headers: { Authorization: `Bearer ${t}`, Accept: "application/json" }, body: form });
    } catch {
      throw new GhgFailure("We could not reach the server. Check your connection and try again.", 0);
    }
    const body = (await res.json().catch(() => null)) as (ProductionImportReport & { message?: string; issues?: Issue[] }) | null;
    if (!res.ok) throw new GhgFailure(body?.message ?? "Something went wrong. Try again.", res.status, Array.isArray(body?.issues) ? body!.issues : []);
    return body as ProductionImportReport;
  },
};

// ---------------------------------------------------------------------------------------------- what is waiting on me
export interface MyAction { kind: "review" | "approve" | "returned" | "order" | "due"; companyId: string; company: string; title: string; detail: string | null; path: string; since: string | null }
export const myActionsApi = { list: (t: string) => call<MyAction[]>(t, "/my-actions") };
