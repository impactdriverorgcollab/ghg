import { ApiFailure } from "./api";
import { announceCopy, recall, remember } from "./offline";

/** Calls to the ID-UECS compliance platform (/api/v1/uecs). It shares sign-in with the rest of the platform. */
const API = process.env.NEXT_PUBLIC_API_URL ?? "";

export const UECS_NAME = "Environmental Compliance";

export class UecsFailure extends ApiFailure {
  constructor(message: string, status: number, public issues: { field: string; message: string }[] = []) {
    super(message, status);
  }
}

const NETWORK = "We could not reach the server. Check your connection and try again.";

async function call<T>(token: string, path: string, init: RequestInit = {}): Promise<T> {
  let res: Response;
  const isForm = typeof FormData !== "undefined" && init.body instanceof FormData;
  try {
    res = await fetch(`${API}/uecs${path}`, {
      ...init,
      headers: { Accept: "application/json", ...(isForm ? {} : { "Content-Type": "application/json" }), Authorization: `Bearer ${token}`, ...init.headers },
    });
  } catch {
    throw new UecsFailure(NETWORK, 0);
  }
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    // empty body
  }
  if (!res.ok) {
    const b = body as { message?: string; issues?: { field: string; message: string }[] } | null;
    throw new UecsFailure(b?.message ?? "Something went wrong. Try again.", res.status, Array.isArray(b?.issues) ? b!.issues : []);
  }
  return body as T;
}

export const qs = (o: Record<string, string | number | boolean | undefined | null>) => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(o)) if (v !== undefined && v !== null && v !== "" && v !== false) p.set(k, String(v));
  const s = p.toString();
  return s ? `?${s}` : "";
};

/** A file from the server. Returns the bytes and the name to save them under. */
export async function fetchFile(token: string, path: string) {
  let res: Response;
  try {
    res = await fetch(`${API}/uecs${path}`, { headers: { Authorization: `Bearer ${token}` } });
  } catch {
    throw new UecsFailure(NETWORK, 0);
  }
  if (!res.ok) throw new UecsFailure(((await res.json().catch(() => null)) as { message?: string } | null)?.message ?? "Something went wrong. Try again.", res.status);
  return { blob: await res.blob(), name: /filename="([^"]+)"/.exec(res.headers.get("Content-Disposition") ?? "")?.[1] ?? "file" };
}

/** Asks for a password reset email. The answer is the same whether or not the address has an account, so the form cannot be used to find out who does. */
export async function requestPasswordReset(email: string) {
  try {
    const res = await fetch(`${API}/auth/forgot-password`, { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify({ email }) });
    if (res.status === 429) throw new UecsFailure("Too many attempts. Wait a minute, then try again.", 429);
  } catch (e) {
    if (e instanceof UecsFailure) throw e;
    throw new UecsFailure(NETWORK, 0);
  }
}

/** A read. When the server cannot be reached and the package allows offline use, the copy kept from the last visit is shown instead. */
async function read<T>(t: string, path: string): Promise<T> {
  try {
    const body = await call<T>(t, path);
    void remember(path, body);
    return body;
  } catch (e) {
    if (e instanceof UecsFailure && e.status === 0) {
      const copy = await recall(path);
      if (copy) {
        announceCopy(copy.savedAt);
        return copy.body as T;
      }
    }
    throw e;
  }
}

export const http = {
  get: <T,>(t: string, path: string) => read<T>(t, path),
  post: <T,>(t: string, path: string, body?: unknown) => call<T>(t, path, { method: "POST", body: JSON.stringify(body ?? {}) }),
  put: <T,>(t: string, path: string, body?: unknown) => call<T>(t, path, { method: "PUT", body: JSON.stringify(body ?? {}) }),
  del: <T,>(t: string, path: string) => call<T>(t, path, { method: "DELETE" }),
  upload: <T,>(t: string, path: string, form: FormData) => call<T>(t, path, { method: "POST", body: form }),
};

// ---------------------------------------------------------------- types

export interface MyOrg {
  id: string;
  name: string;
  package: string;
  status: string;
  member_id: string;
  full_name: string | null;
  role_key: string;
  role_name: string;
  permissions: string[];
  /** The last day of access, for an outside person with time-limited access. */
  access_ends_on?: string | null;
  /** What this organisation's package includes. */
  packageInfo?: { name: string; features: Record<string, boolean>; offlineDays: number };
}
export interface Me {
  userId: string;
  email: string | null;
  platformAdmin: boolean;
  organisations: MyOrg[];
}
export interface FieldMeta {
  key: string;
  label: string;
  type: "text" | "longtext" | "int" | "number" | "date" | "bool" | "enum" | "ref" | "member" | "textarray";
  required: boolean;
  options?: { value: string; label: string }[];
  ref?: string;
  refGlobal?: { table: string };
  list: boolean;
  filter: boolean;
  readOnly: boolean;
  help?: string;
  max?: number;
  min?: number;
  default?: unknown;
}
export interface EntityMeta {
  name: string;
  label: string;
  plural: string;
  labelField: string;
  fields: FieldMeta[];
  canWriteWith: string[];
  /** The fields a list can be sorted by. */
  sortable?: string[];
}
// A register row. Its fields are described by the server at run time (see EntityMeta), so their types are not known here.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Row = Record<string, any> & { id: string };
export interface Page<T = Row> {
  rows: T[];
  total: number;
}

/** What a status means, in the words people use. */
export function words(s: string | null | undefined) {
  if (!s) return "";
  const t = s.replace(/_/g, " ");
  return t.charAt(0).toUpperCase() + t.slice(1);
}

export function formatDate(s: string | null | undefined) {
  if (!s) return "";
  const d = new Date(`${s.slice(0, 10)}T00:00:00`);
  return Number.isNaN(d.getTime()) ? s : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}
export function formatDateTime(s: string | null | undefined) {
  if (!s) return "";
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? s : d.toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

/** The permission keys the server hands out, used to decide what to show. */
export type Permission = string;
