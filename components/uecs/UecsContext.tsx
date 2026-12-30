"use client";

import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { clearSession, getToken } from "@/lib/session";
import { forgetIfSignedOut, remember, setOfflineDays } from "@/lib/offline";
import { fetchFile, http, type EntityMeta, type Me, type MyOrg } from "@/lib/uecs";

export interface MfaStatus { required: boolean; enrolled: boolean; verified: boolean; pending: boolean; canTurnOff: boolean; recoveryCodesLeft: number; firstPass?: boolean }
type State = { kind: "loading" } | { kind: "error"; message: string } | { kind: "mfa"; status: MfaStatus } | { kind: "ready"; me: Me; entities: EntityMeta[]; codeReminder?: boolean };

/** Calls that are already about the chosen organisation, so a screen never has to build the address itself. */
export interface OrgApi {
  get: <T,>(path: string) => Promise<T>;
  post: <T,>(path: string, body?: unknown) => Promise<T>;
  put: <T,>(path: string, body?: unknown) => Promise<T>;
  del: <T,>(path: string) => Promise<T>;
  upload: <T,>(path: string, form: FormData) => Promise<T>;
  file: (path: string) => Promise<{ blob: Blob; name: string }>;
  /** For things that are not about one organisation: the regulatory library and shared lists. */
  root: { get: <T,>(path: string) => Promise<T>; post: <T,>(path: string, body?: unknown) => Promise<T>; put: <T,>(path: string, body?: unknown) => Promise<T>; del: <T,>(path: string) => Promise<T>; upload: <T,>(path: string, form: FormData) => Promise<T>; file: (path: string) => Promise<{ blob: Blob; name: string }> };
}

interface Value {
  state: State;
  org: MyOrg | null;
  api: OrgApi;
  /** A person with several organisations picks one. People with one never see a choice. */
  setOrgId: (id: string) => void;
  can: (...permissions: string[]) => boolean;
  entity: (name: string) => EntityMeta | undefined;
  reload: () => void;
  signOut: () => void;
}

const Ctx = createContext<Value | null>(null);
const ORG_KEY = "uecs.org";
const remembered = () => {
  try {
    return window.localStorage.getItem(ORG_KEY);
  } catch {
    return null;
  }
};

const token = () => {
  const t = getToken();
  if (!t) throw new Error("You are signed out. Sign in again.");
  return t;
};

/** One call for who you are and which organisations you belong to. Sends signed-out visitors to the sign-in page. */
export function UecsProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [state, setState] = useState<State>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [orgId, setOrgId] = useState<string | null>(null);

  const signOut = useCallback(() => {
    clearSession();
    try {
      window.localStorage.removeItem(ORG_KEY);
    } catch {
      // nothing to forget
    }
    router.replace("/uecs/sign-in");
  }, [router]);

  useEffect(() => {
    const t = getToken();
    if (!t) {
      void forgetIfSignedOut();
      router.replace(`/uecs/sign-in?redirect=${encodeURIComponent(window.location.pathname)}`);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        // The code step comes first: until it is done for this sign-in, nothing else will answer.
        const mfa = await http.get<MfaStatus>(t, "/mfa/status");
        if (mfa.pending) {
          if (!cancelled) setState({ kind: "mfa", status: mfa });
          return;
        }
        const [me, meta] = await Promise.all([http.get<Me>(t, "/me"), http.get<{ entities: EntityMeta[] }>(t, "/meta")]);
        // what the package allows decides whether anything may be kept on this device
        await setOfflineDays(Math.max(0, ...me.organisations.map((o) => o.packageInfo?.offlineDays ?? 0)));
        void remember("/mfa/status", mfa);
        void remember("/me", me);
        void remember("/meta", meta);
        if (!cancelled) setState({ kind: "ready", me, entities: meta.entities, codeReminder: !!mfa.firstPass });
      } catch (e) {
        if (cancelled) return;
        if (e instanceof Error && "status" in e && (e as { status: number }).status === 401) return signOut();
        if (e instanceof Error && "status" in e && (e as { status: number }).status === 403 && /sign-in code/i.test(e.message)) return setAttempt((n) => n + 1);
        setState({ kind: "error", message: e instanceof Error ? e.message : "Something went wrong. Try again." });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [attempt, router, signOut]);

  const value = useMemo<Value>(() => {
    const orgs = state.kind === "ready" ? state.me.organisations : [];
    const org = orgs.find((o) => o.id === (orgId ?? remembered())) ?? orgs[0] ?? null;
    const base = org ? `/orgs/${org.id}` : "";
    const api: OrgApi = {
      get: (p) => http.get(token(), base + p),
      post: (p, b) => http.post(token(), base + p, b),
      put: (p, b) => http.put(token(), base + p, b),
      del: (p) => http.del(token(), base + p),
      upload: (p, f) => http.upload(token(), base + p, f),
      file: (p) => fetchFile(token(), base + p),
      root: { get: (p) => http.get(token(), p), post: (p, b) => http.post(token(), p, b), put: (p, b) => http.put(token(), p, b), del: (p) => http.del(token(), p), upload: (p, f) => http.upload(token(), p, f), file: (p) => fetchFile(token(), p) },
    };
    const perms = new Set(org?.permissions ?? []);
    const choose = (id: string) => {
      try {
        window.localStorage.setItem(ORG_KEY, id);
      } catch {
        // storage blocked: the choice lasts for this visit only
      }
      setOrgId(id);
    };
    return {
      state,
      org,
      api,
      setOrgId: choose,
      can: (...p) => p.length === 0 || p.some((x) => perms.has(x)),
      entity: (name) => (state.kind === "ready" ? state.entities.find((e) => e.name === name) : undefined),
      reload: () => setAttempt((n) => n + 1),
      signOut,
    };
  }, [state, orgId, signOut]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useUecs() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useUecs must be used inside UecsProvider");
  return v;
}
