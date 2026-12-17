import type { Metadata } from "next";
import { Suspense } from "react";
import { UecsShell } from "@/components/uecs/UecsShell";

export const metadata: Metadata = { title: { default: "Environmental Compliance", template: "%s | Environmental Compliance" } };

// The menu reads the current address (usePathname), which needs a Suspense boundary above it under Cache Components.
export default function UecsLayout({ children }: LayoutProps<"/uecs">) {
  return (
    <div className="uecs-theme contents">
      <Suspense fallback={<div className="h-dvh bg-canvas" role="status" aria-label="Loading" />}>
        <UecsShell>{children}</UecsShell>
      </Suspense>
    </div>
  );
}
