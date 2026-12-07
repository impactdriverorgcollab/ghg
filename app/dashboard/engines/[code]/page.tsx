import type { Metadata } from "next";
import { Suspense } from "react";
import { EngineDetail } from "@/components/dashboard/EngineDetail";

export const metadata: Metadata = { title: "Engine" };

// useParams() reads the engine code from the address, which needs a Suspense boundary under Cache Components.
export default function EnginePage() {
  return (
    <Suspense fallback={<div className="h-40 animate-pulse rounded-lg bg-white motion-reduce:animate-none" role="status" aria-label="Loading" />}>
      <EngineDetail />
    </Suspense>
  );
}
