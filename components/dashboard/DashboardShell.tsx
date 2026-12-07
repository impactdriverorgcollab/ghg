"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Alert, Button } from "@/components/ui/form";
import { getUser } from "@/lib/session";
import { Header } from "./Header";
import { MeProvider, useMeState } from "./MeContext";
import { Sidebar } from "./Sidebar";

/** The frame every signed-in screen sits in: navy menu on the left, white header on top, pale page behind. */
export function DashboardShell({ children }: { children: ReactNode }) {
  return (
    <MeProvider>
      <Frame>{children}</Frame>
    </MeProvider>
  );
}

function Frame({ children }: { children: ReactNode }) {
  const { state, reload, signOut } = useMeState();
  const [isExpanded, setIsExpanded] = useState(false);
  const [email, setEmail] = useState("");
  const me = state.kind === "ready" ? state.me : null;

  useEffect(() => {
    // read after mount: the session lives in browser storage
    const id = setTimeout(() => setEmail(getUser()?.email ?? ""), 0);
    return () => clearTimeout(id);
  }, []);

  useEffect(() => {
    if (!isExpanded) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setIsExpanded(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [isExpanded]);

  const toggle = () => setIsExpanded((v) => !v);

  return (
    <div className="flex h-dvh overflow-hidden bg-canvas text-gray-900">
      <Sidebar me={me} isExpanded={isExpanded} onToggle={toggle} onSignOut={signOut} />
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <Header me={me} email={me?.email ?? email} onSidebarToggle={toggle} onSignOut={signOut} />
        <main className="scrollbar-page flex-1 overflow-y-auto">
          <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
            {state.kind === "loading" && <PageSkeleton />}
            {state.kind === "error" && (
              <div className="max-w-md space-y-4">
                <h1 className="text-2xl font-semibold tracking-tight text-gray-900">We could not check your access</h1>
                <Alert>{state.message}</Alert>
                <div className="max-w-48">
                  <Button onClick={reload}>Try again</Button>
                </div>
              </div>
            )}
            {state.kind === "ready" && children}
          </div>
        </main>
      </div>
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div className="animate-pulse space-y-6 motion-reduce:animate-none" role="status" aria-label="Loading">
      <div className="h-8 w-64 rounded-lg bg-gray-200" />
      <div className="h-20 rounded-lg bg-primary-900/10" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-28 rounded-lg bg-white" />
        ))}
      </div>
      <div className="h-56 rounded-lg bg-white" />
    </div>
  );
}
