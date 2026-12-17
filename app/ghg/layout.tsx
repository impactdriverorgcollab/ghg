import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { GhgShell } from "@/components/ghg/GhgShell";

export const metadata: Metadata = { title: { default: "GHG reporting", template: "%s | GHG reporting" } };

// The GHG reporting tool is a later release (the product scope puts GHG inventory, methane, LDAR and GHGEMP management in phase 3). Its code stays, but nobody can reach it
// until NEXT_PUBLIC_GHG_ENABLED is set to true. Everyone is sent to the compliance platform instead.
// The menu reads the current address (usePathname), which needs a Suspense boundary above it under Cache Components.
export default function GhgLayout({ children }: LayoutProps<"/ghg">) {
  if (process.env.NEXT_PUBLIC_GHG_ENABLED !== "true") redirect("/uecs");
  return (
    <div className="ghg-theme contents">
      <Suspense fallback={<div className="h-dvh bg-canvas" role="status" aria-label="Loading" />}>
        <GhgShell>{children}</GhgShell>
      </Suspense>
    </div>
  );
}
