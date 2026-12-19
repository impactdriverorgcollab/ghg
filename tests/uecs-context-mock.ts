import { vi } from "vitest";

/**
 * A stand-in for the signed-in context every compliance screen reads. `ctx` is what the screens see. A test sets what the server
 * would answer with `serve({ "/obligations": {...} })` and what the person is allowed to do with `allow(...)`.
 */
type Answer = unknown | ((path: string, body?: unknown) => unknown);

export const calls: { method: string; path: string; body?: unknown }[] = [];
let routes: Record<string, Answer> = {};
let permissions = new Set<string>();

function answer(method: string, path: string, body?: unknown) {
  calls.push({ method, path, body });
  // The longest matching address wins, so "/obligations/abc" beats "/obligations".
  const key = Object.keys(routes)
    .filter((k) => path === k || path.startsWith(`${k}?`) || path.startsWith(`${k}/`) || (k.endsWith("*") && path.startsWith(k.slice(0, -1))))
    .sort((a, b) => b.length - a.length)[0];
  if (key === undefined) return Promise.reject(new Error(`No answer set for ${method} ${path}`));
  const a = routes[key];
  try {
    return Promise.resolve(typeof a === "function" ? (a as (p: string, b?: unknown) => unknown)(path, body) : a);
  } catch (e) {
    return Promise.reject(e);
  }
}

const api = {
  get: vi.fn((p: string) => answer("GET", p)),
  post: vi.fn((p: string, b?: unknown) => answer("POST", p, b)),
  put: vi.fn((p: string, b?: unknown) => answer("PUT", p, b)),
  del: vi.fn((p: string) => answer("DELETE", p)),
  upload: vi.fn((p: string) => answer("UPLOAD", p)),
  file: vi.fn(() => Promise.resolve({ blob: new Blob(["x"]), name: "x" })),
  root: {
    get: vi.fn((p: string) => answer("GET", p)),
    post: vi.fn((p: string, b?: unknown) => answer("POST", p, b)),
    put: vi.fn((p: string, b?: unknown) => answer("PUT", p, b)),
    del: vi.fn((p: string) => answer("DELETE", p)),
    upload: vi.fn((p: string) => answer("UPLOAD", p)),
    file: vi.fn(() => Promise.resolve({ blob: new Blob(["x"]), name: "x" })),
  },
};

export const org = { id: "org-1", name: "Demo Oil", package: "essential", status: "active", member_id: "me", full_name: "Me", role_key: "organisation_admin", role_name: "Organisation administrator", permissions: [] as string[], access_ends_on: null as string | null };

export const ctx = {
  state: { kind: "ready" as const, me: { userId: "u1", email: "me@example.test", platformAdmin: false, organisations: [org] }, entities: [] as unknown[] },
  org,
  api,
  setOrgId: vi.fn(),
  can: (...p: string[]) => p.length === 0 || p.some((x) => permissions.has(x)),
  entity: (name: string) => (ctx.state.entities as { name: string }[]).find((e) => e.name === name),
  reload: vi.fn(),
  signOut: vi.fn(),
};

export const serve = (r: Record<string, Answer>) => {
  routes = r;
};
export const allow = (...p: string[]) => {
  permissions = new Set(p);
  org.permissions = p;
};
export const defineEntities = (e: unknown[]) => {
  ctx.state.entities = e;
};
export const resetCtx = () => {
  calls.length = 0;
  routes = {};
  permissions = new Set();
  org.permissions = [];
  org.access_ends_on = null;
  ctx.state.entities = [];
  for (const fn of [api.get, api.post, api.put, api.del, api.upload, api.root.get, api.root.post, api.root.put, api.root.del, api.root.upload]) fn.mockClear();
  ctx.reload.mockClear();
  ctx.signOut.mockClear();
};
export const useUecs = () => ctx;
