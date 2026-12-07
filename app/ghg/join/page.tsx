import type { Metadata } from "next";
import { Suspense } from "react";
import { SignInSkeleton } from "@/components/auth/SignInShell";
import { GhgJoin } from "@/components/ghg/GhgAccess";

export const metadata: Metadata = { title: "Accept your invitation" };

export default function Page() {
  return (
    <Suspense fallback={<SignInSkeleton />}>
      <GhgJoin />
    </Suspense>
  );
}
