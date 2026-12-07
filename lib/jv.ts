import { ApiFailure } from "./api";

/** Calls to the JV module that need a signed-in account. Throws ApiFailure like the rest of the app. */
const API = process.env.NEXT_PUBLIC_API_URL ?? "";

async function authed<T>(token: string, path: string, init: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API}/jv${path}`, {
      ...init,
      headers: { Accept: "application/json", "Content-Type": "application/json", Authorization: `Bearer ${token}`, ...init.headers },
    });
  } catch {
    throw new ApiFailure("We could not reach the server. Check your connection and try again.", 0);
  }
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    // empty body
  }
  if (!res.ok) {
    const errors = (body as { errors?: { field: string; message: string }[] })?.errors;
    const fieldErrors: Record<string, string> = {};
    if (Array.isArray(errors)) for (const e of errors) if (e.field && !fieldErrors[e.field]) fieldErrors[e.field] = e.message;
    throw new ApiFailure(
      (body as { message?: string })?.message ?? Object.values(fieldErrors)[0] ?? "Something went wrong. Try again.",
      res.status,
      fieldErrors,
    );
  }
  return body as T;
}

export const ROLES = [
  "uptonville_submitter", "id_analyst", "uptonville_reviewer", "jsc_member", "jv_admin",
  "client_submitter", "uptonville_esg_lead", "client_executive",
] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABELS: Record<string, string> = {
  uptonville_submitter: "Uptonville submitter",
  id_analyst: "Impact Driver analyst",
  uptonville_reviewer: "Uptonville technical reviewer",
  jsc_member: "Joint Steering Committee member",
  jv_admin: "JV administrator",
  client_submitter: "Client data submitter",
  uptonville_esg_lead: "Uptonville ESG lead",
  client_executive: "Client executive",
};

export const isClientRole = (r: string) => r === "client_submitter" || r === "client_executive";

export interface AccessRequest {
  id: string;
  core_user_id?: string;
  email?: string;
  full_name?: string | null;
  organisation_name: string;
  kind: "operator" | "team";
  message: string | null;
  status: "pending" | "approved" | "rejected" | "withdrawn";
  decision_note: string | null;
  created_at: string;
}

export interface Me {
  email: string;
  emailVerified: boolean;
  roles: Role[];
  internal: boolean;
  clientId: string | null;
  clientName: string | null;
  justGranted: string[];
  invitationNotes: string[];
  invitationWaitingForVerification: boolean;
  pendingInvitations: { role: Role; client_name: string | null }[];
  accessRequest: AccessRequest | null;
  canRequestAccess: boolean;
}

export const getMe = (token: string) => authed<Me>(token, "/me");

export const requestAccess = (token: string, body: { kind: "operator" | "team"; organisationName: string; message?: string }) =>
  authed<AccessRequest>(token, "/access-requests", { method: "POST", body: JSON.stringify(body) });

export const withdrawRequest = (token: string) => authed<{ withdrawn: boolean }>(token, "/access-requests/current", { method: "DELETE" });

// ---- administration (JV administrators only)

export interface Client {
  id: string;
  name: string;
  users: number;
  projects: number;
}
export interface Invitation {
  id: string;
  email: string;
  role: Role;
  client_name: string | null;
  status: "pending" | "accepted" | "revoked";
  expires_at: string;
  created_at: string;
}
export interface RoleAssignment {
  id: string;
  email: string | null;
  core_user_id: string;
  role: Role;
  client_name: string | null;
  source: string;
  created_at: string;
}

export const admin = {
  requests: (t: string, status?: string) => authed<AccessRequest[]>(t, `/admin/access-requests${status ? `?status=${status}` : ""}`),
  approve: (t: string, id: string, body: { role: Role; clientId?: string; newClientName?: string; note?: string }) =>
    authed(t, `/admin/access-requests/${id}/approve`, { method: "POST", body: JSON.stringify(body) }),
  reject: (t: string, id: string, note: string) => authed(t, `/admin/access-requests/${id}/reject`, { method: "POST", body: JSON.stringify({ note }) }),
  invitations: (t: string) => authed<Invitation[]>(t, "/admin/invitations"),
  invite: (t: string, body: { email: string; role: Role; clientId?: string; newClientName?: string }) =>
    authed<Invitation>(t, "/admin/invitations", { method: "POST", body: JSON.stringify(body) }),
  revokeInvitation: (t: string, id: string) => authed(t, `/admin/invitations/${id}`, { method: "DELETE" }),
  resendInvitation: (t: string, id: string) => authed<{ queued: boolean }>(t, `/admin/invitations/${id}/resend`, { method: "POST" }),
  clients: (t: string) => authed<Client[]>(t, "/admin/clients"),
  addClient: (t: string, name: string) => authed<Client>(t, "/admin/clients", { method: "POST", body: JSON.stringify({ name }) }),
  roles: (t: string) => authed<RoleAssignment[]>(t, "/admin/roles"),
  revokeRole: (t: string, id: string) => authed(t, `/admin/roles/${id}`, { method: "DELETE" }),
};

// ---- projects and reports

export type ProjectStatus = "draft" | "submitted" | "in_review" | "returned" | "reviewed" | "signed_off" | "complete" | "merged";

export const STATUS_LABELS: Record<ProjectStatus, string> = {
  draft: "Draft",
  submitted: "Submitted",
  in_review: "In review",
  returned: "Returned",
  reviewed: "Reviewed",
  signed_off: "Signed off",
  complete: "Complete",
  merged: "Merged",
};

export interface ProjectSummary {
  id: string;
  reference_code: string;
  title: string;
  status: ProjectStatus;
  /** Only returned to internal accounts. */
  kind?: "reference" | "client";
  project_type?: string | null;
  updated_at?: string;
}

export interface ClientReport {
  id: string;
  project_id: string;
  status: "cosigned" | "delivered";
  cosigned_at: string | null;
}

export const listProjects = (token: string) => authed<ProjectSummary[]>(token, "/projects");
export const listClientReports = (token: string) => authed<ClientReport[]>(token, "/client/reports");

// ---- the framework dashboard and the eight engines (internal accounts only)

export type Stage = "interview" | "mapping" | "awaiting_signoff" | "signed_off";
export const STAGE_LABELS: Record<Stage, string> = {
  interview: "In interview",
  mapping: "Engine mapping & review",
  awaiting_signoff: "Awaiting sign-off",
  signed_off: "Signed off",
};

export interface EngineCoverage {
  code: string;
  name: string;
  function: string;
  contributors: number;
  totalProjects: number;
}

export interface FrameworkOverview {
  projects: { total: number; interview: number; mapping: number; awaitingSignoff: number; signedOff: number };
  needsAttention: { id: string; title: string; reference_code: string; project_type: string | null; status: ProjectStatus; stage: Stage }[];
  engines: EngineCoverage[];
}

export interface EngineContributors {
  code: string;
  name: string;
  function: string;
  totalProjects: number;
  contributors: number;
  projects: { id: string; title: string; reference_code: string; project_type: string | null; status: ProjectStatus; insight: string | null; partial: boolean }[];
}

export const engines = {
  overview: (t: string) => authed<FrameworkOverview>(t, "/engines/overview"),
  contributors: (t: string, code: string) => authed<EngineContributors>(t, `/engines/${encodeURIComponent(code)}/contributors`),
};
