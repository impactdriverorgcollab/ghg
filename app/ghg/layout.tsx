import type { Metadata } from "next";
import { Suspense } from "react";
import { GhgShell } from "@/components/ghg/GhgShell";

export const metadata: Metadata = { title: { default: "GHG reporting", template: "%s | GHG reporting" } };

// The menu reads the current address (usePathname), which needs a Suspense boundary above it under Cache Components.
export default function GhgLayout({ children }: LayoutProps<"/ghg">) {
  return (
    <div className="ghg-theme contents">
      <Suspense fallback={<div className="h-dvh bg-canvas" role="status" aria-label="Loading" />}>
        <GhgShell>{children}</GhgShell>
      </Suspense>
    </div>
  );
}
