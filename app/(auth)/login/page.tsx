import type { Metadata } from "next";
import { Suspense } from "react";
import { SignInSkeleton } from "@/components/auth/SignInShell";
import { LoginForm } from "@/components/auth/LoginForm";

export const metadata: Metadata = { title: "Sign in" };

// useSearchParams() (the ?redirect= value) needs a Suspense boundary under Cache Components.
export default function LoginPage() {
  return (
    <Suspense fallback={<SignInSkeleton />}>
      <LoginForm />
    </Suspense>
  );
}
