"use client";

import { Button } from "@/components/ui/form";

export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5">
      <h1 className="mb-3 text-2xl font-semibold tracking-tight text-gray-900">Something went wrong</h1>
      <p className="mb-6 text-base text-gray-700">The page could not load. Try again, and if it keeps happening, tell your administrator.</p>
      <div className="max-w-48">
        <Button onClick={reset}>Try again</Button>
      </div>
    </main>
  );
}
