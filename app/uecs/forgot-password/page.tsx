import type { Metadata } from "next";
import { Suspense } from "react";
import { SignInSkeleton } from "@/components/auth/SignInShell";
import { UecsForgotPassword } from "@/components/uecs/UecsSignUp";

export const metadata: Metadata = { title: "Reset your password" };

// Next.js checks, in development only, that moving between pages is instant. These pages show their content once the signed-in person is known, so the check cannot apply and, when it fails, it stops the dev server.
export const instant = false;

// useSearchParams() needs a Suspense boundary under Cache Components.
export default function Page() {
  return (
    <Suspense fallback={<SignInSkeleton />}>
      <UecsForgotPassword />
    </Suspense>
  );
}
