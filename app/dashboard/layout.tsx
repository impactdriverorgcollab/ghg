import type { Metadata } from "next";
import { Suspense } from "react";
import { DashboardShell } from "@/components/dashboard/DashboardShell";

export const metadata: Metadata = { title: { default: "Dashboard", template: "%s | JV Tool" } };

// The menu reads the current address (usePathname), and the page may read the address too. Under Cache Components both
// need a Suspense boundary above them, or the framework cannot prepare the page ahead of time.
export default function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  return (
    <Suspense fallback={<div className="h-dvh bg-canvas" role="status" aria-label="Loading" />}>
      <DashboardShell>{children}</DashboardShell>
    </Suspense>
  );
}
