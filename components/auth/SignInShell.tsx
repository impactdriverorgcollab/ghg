import Image from "next/image";
import type { ReactNode } from "react";
import { ArrowLeftIcon } from "@/components/ui/icons";

/** Where "Back to Website" goes. Set NEXT_PUBLIC_WEBSITE_URL; with no value the link is left out rather than pointing nowhere. */
const WEBSITE_URL = process.env.NEXT_PUBLIC_WEBSITE_URL;

/**
 * The sign in page from the Figma design: one centred card on the navy patterned background, with a
 * "Back to Website" link at the top left. On a phone the card keeps its margins and the link sits above it.
 */
export function SignInShell({ children }: { children: ReactNode }) {
  return (
    <div className="relative isolate flex min-h-dvh flex-col bg-primary-900">
      {/* Decorative pattern, faded into the navy. */}
      <Image src="/images/auth-pattern.png" alt="" fill priority sizes="100vw" className="-z-10 object-cover opacity-30" />

      {/* On wide screens the link floats over the corner, so the card can use the whole height and the page never needs to scroll. */}
      <header className="px-5 pt-5 sm:absolute sm:left-0 sm:top-0 sm:px-10 sm:pt-8">
        {WEBSITE_URL && (
          <a href={WEBSITE_URL} className="inline-flex min-h-11 items-center gap-3 text-base text-white underline-offset-4 hover:underline">
            <ArrowLeftIcon className="size-6" />
            Back to Website
          </a>
        )}
      </header>

      <main className="flex flex-1 items-center justify-center px-4 pb-6 pt-3 sm:px-8 sm:py-4">
        <div className="w-full max-w-xl rounded-3xl bg-primary-50 px-6 py-8 sm:px-12 sm:py-7 short:py-5">{children}</div>
      </main>
    </div>
  );
}

/** Shown while the sign in code loads. Same card, so the page does not jump. */
export function SignInSkeleton() {
  return (
    <SignInShell>
      <div className="animate-pulse motion-reduce:animate-none" role="status" aria-label="Loading">
        <div className="mx-auto mb-3 h-9 w-3/4 rounded bg-gray-200" />
        <div className="mx-auto mb-6 h-5 w-2/3 rounded bg-gray-200" />
        <div className="space-y-4">
          <div className="h-12 rounded-lg bg-gray-200" />
          <div className="h-12 rounded-lg bg-gray-200" />
          <div className="h-12 rounded-lg bg-gray-200" />
          <div className="h-12 rounded-lg bg-gray-200" />
        </div>
      </div>
    </SignInShell>
  );
}
