"use client";

import { useEffect, useState, type ReactNode } from "react";
import { ApiFailure } from "@/lib/api";
import { getToken } from "@/lib/session";
import { Alert, Button } from "@/components/ui/form";

export const fail = (e: unknown) => (e instanceof ApiFailure ? e.message : "Something went wrong. Try again.");

export type Resource<T> = { kind: "loading" } | { kind: "error"; message: string } | { kind: "ok"; data: T };

/** Loads once, and again when reload() is called. `load` must be a stable function (defined outside components). */
export function useResource<T>(load: (token: string) => Promise<T>) {
  const [state, setState] = useState<Resource<T>>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const token = getToken();
    if (!token) return;
    let cancelled = false;
    (async () => {
      try {
        const data = await load(token);
        if (!cancelled) setState({ kind: "ok", data });
      } catch (e) {
        if (!cancelled) setState({ kind: "error", message: fail(e) });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [load, attempt]);
  const reload = () => {
    setState({ kind: "loading" });
    setAttempt((n) => n + 1);
  };
  return [state, reload] as const;
}

export function Loaded<T>({
  resource,
  reload,
  empty,
  children,
}: {
  resource: Resource<T>;
  reload: () => void;
  /** Return a sentence to show instead of the content, for example when the list is empty. */
  empty?: (d: T) => ReactNode | null;
  children: (d: T) => ReactNode;
}) {
  if (resource.kind === "loading") {
    return (
      <div className="animate-pulse space-y-3 motion-reduce:animate-none" role="status" aria-label="Loading">
        <div className="h-20 rounded-lg bg-white" />
        <div className="h-20 rounded-lg bg-white" />
      </div>
    );
  }
  if (resource.kind === "error") {
    return (
      <div className="max-w-md space-y-3">
        <Alert>{resource.message}</Alert>
        <div className="max-w-48">
          <Button variant="secondary" onClick={reload}>
            Try again
          </Button>
        </div>
      </div>
    );
  }
  const message = empty?.(resource.data);
  if (message) return <div className="rounded-lg bg-white p-5 text-base text-gray-700">{message}</div>;
  return <>{children(resource.data)}</>;
}
