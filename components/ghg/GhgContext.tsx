"use client";

import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { ghg, type Company, type GhgAccess } from "@/lib/ghg";
import { clearSession, getToken } from "@/lib/session";

type State = { kind: "loading" } | { kind: "error"; message: string } | { kind: "ready"; access: GhgAccess; companies: Company[] };

interface Value {
  state: State;
  /** The operator company the screens are showing. People with one company never see a choice. */
  company: Company | null;
  setCompanyId: (id: string) => void;
  /** Whether this person may enter and correct data for the chosen company. */
  canWrite: boolean;
  reload: () => void;
  signOut: () => void;
}

const Ctx = createContext<Value | null>(null);

/** The operator a person last chose is remembered on this device, so a reload does not send them back to the first one. */
const COMPANY_KEY = "ghg.company";
const remembered = () => {
  try {
    return window.localStorage.getItem(COMPANY_KEY);
  } catch {
    return null;
  }
};

/** One call for who you are and which companies you can see. Sends signed-out visitors to the sign-in page. */
export function GhgProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [state, setState] = useState<State>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [companyId, setCompanyId] = useState<string | null>(null);

  const signOut = useCallback(() => {
    clearSession();
    try {
      window.localStorage.removeItem(COMPANY_KEY);
    } catch {
      // nothing to forget
    }
    router.replace("/ghg/sign-in");
  }, [router]);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      router.replace(`/ghg/sign-in?redirect=${encodeURIComponent(window.location.pathname)}`);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const [access, companies] = await Promise.all([ghg.me(token), ghg.companies(token).catch(() => [] as Company[])]);
        if (!cancelled) setState({ kind: "ready", access, companies });
      } catch (e) {
        if (cancelled) return;
        if (e instanceof Error && "status" in e && (e as { status: number }).status === 401) return signOut();
        setState({ kind: "error", message: e instanceof Error ? e.message : "Something went wrong. Try again." });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [attempt, router, signOut]);

  const value = useMemo<Value>(() => {
    const companies = state.kind === "ready" ? state.companies : [];
    const company = companies.find((c) => c.id === (companyId ?? remembered())) ?? companies[0] ?? null;
    let canWrite = false;
    if (state.kind === "ready" && company) {
      canWrite = state.access.isAdmin || state.access.roles.some((r) => r.companyId === company.id && ["data_entry", "reviewer", "approver"].includes(r.role));
    }
    const choose = (id: string) => {
      try {
        window.localStorage.setItem(COMPANY_KEY, id);
      } catch {
        // storage blocked: the choice lasts for this visit only
      }
      setCompanyId(id);
    };
    return { state, company, setCompanyId: choose, canWrite, reload: () => setAttempt((n) => n + 1), signOut };
  }, [state, companyId, signOut]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useGhg() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useGhg must be used inside GhgProvider");
  return v;
}
