"use client";

import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { ApiFailure } from "@/lib/api";
import { getMe, type Me, type Role } from "@/lib/jv";
import { clearSession, getToken } from "@/lib/session";

type State = { kind: "loading" } | { kind: "error"; message: string } | { kind: "ready"; me: Me };

interface Value {
  state: State;
  /** Loads /jv/me again, for example after a request is sent or withdrawn. */
  reload: () => void;
  signOut: () => void;
}

const MeContext = createContext<Value | null>(null);

/** One call to /jv/me for the whole dashboard. Sends signed-out visitors to the sign-in page. */
export function MeProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [state, setState] = useState<State>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);

  const signOut = useCallback(() => {
    clearSession();
    router.replace("/login");
  }, [router]);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      router.replace(`/login?redirect=${encodeURIComponent(window.location.pathname)}`);
      return;
    }
    let cancelled = false;
    getMe(token)
      .then((me) => !cancelled && setState({ kind: "ready", me }))
      .catch((error) => {
        if (cancelled) return;
        if (error instanceof ApiFailure && error.status === 401) {
          clearSession();
          router.replace(`/login?redirect=${encodeURIComponent(window.location.pathname)}`);
          return;
        }
        setState({ kind: "error", message: error instanceof ApiFailure ? error.message : "Something went wrong. Try again." });
      });
    return () => {
      cancelled = true;
    };
  }, [attempt, router]);

  const reload = useCallback(() => {
    setState({ kind: "loading" });
    setAttempt((n) => n + 1);
  }, []);

  const value = useMemo(() => ({ state, reload, signOut }), [state, reload, signOut]);
  return <MeContext.Provider value={value}>{children}</MeContext.Provider>;
}

export function useMeState() {
  const value = useContext(MeContext);
  if (!value) throw new Error("useMeState must be used inside MeProvider");
  return value;
}

/** For screens rendered only once the account is loaded. */
export function useMe() {
  const { state, reload } = useMeState();
  if (state.kind !== "ready") throw new Error("useMe called before the account loaded");
  return { me: state.me, reload };
}

export const hasRole = (me: Me, ...roles: Role[]) => roles.some((r) => me.roles.includes(r));
