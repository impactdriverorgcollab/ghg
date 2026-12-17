import { Suspense, type ReactNode } from "react";

/** Reads the address parameter under a Suspense boundary, which Cache Components needs for a page whose address has a variable part. */
export function WithParam({ params, render }: { params: Promise<Record<string, string>>; render: (p: Record<string, string>) => ReactNode }) {
  return (
    <Suspense fallback={<div role="status" aria-label="Loading" className="h-40 animate-pulse rounded-lg bg-white motion-reduce:animate-none" />}>
      <Resolved params={params} render={render} />
    </Suspense>
  );
}

async function Resolved({ params, render }: { params: Promise<Record<string, string>>; render: (p: Record<string, string>) => ReactNode }) {
  return <>{render(await params)}</>;
}
