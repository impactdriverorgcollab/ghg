import type { Metadata } from "next";
import { Suspense } from "react";
import { SignInSkeleton } from "@/components/auth/SignInShell";
import { GhgSignIn } from "@/components/ghg/GhgAccess";

export const metadata: Metadata = { title: "Sign in" };

// useSearchParams() (the ?redirect= value) needs a Suspense boundary under Cache Components.
export default function Page() {
  return (
    <Suspense fallback={<SignInSkeleton />}>
      <GhgSignIn />
    </Suspense>
  );
}
