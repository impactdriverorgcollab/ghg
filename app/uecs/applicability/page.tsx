import type { Metadata } from "next";
import { Suspense } from "react";
import { Applicability } from "@/components/uecs/Applicability";

export const metadata: Metadata = { title: "Applicability register" };

// Next.js checks, in development only, that moving between pages is instant. These pages show their content once the signed-in person is known, so the check cannot apply and, when it fails, it stops the dev server.
export const instant = false;

// useSearchParams() (the filters in the address) needs a Suspense boundary under Cache Components.
export default function Page() {
  return (
    <Suspense fallback={<div role="status" aria-label="Loading" className="h-40 animate-pulse rounded-lg bg-white motion-reduce:animate-none" />}>
      <Applicability />
    </Suspense>
  );
}
