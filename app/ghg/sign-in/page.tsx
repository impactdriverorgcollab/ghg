import type { Metadata } from "next";
import { Suspense } from "react";
import { SignInSkeleton } from "@/components/auth/SignInShell";
import { GhgSignIn } from "@/components/ghg/GhgAccess";

export const metadata: Metadata = { title: "Sign in" };

// Next.js checks, in development only, that moving between pages is instant. These pages show their content once the signed-in person is known, so the check cannot apply and, when it fails, it stops the dev server.
export const instant = false;

// useSearchParams() (the ?redirect= value) needs a Suspense boundary under Cache Components.
export default function Page() {
  return (
    <Suspense fallback={<SignInSkeleton />}>
      <GhgSignIn />
    </Suspense>
  );
}
