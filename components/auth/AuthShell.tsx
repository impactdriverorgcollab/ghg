import Image from "next/image";
import type { ReactNode } from "react";

interface AuthShellProps {
  /** Large line on the brand panel (desktop). */
  tagline: string;
  /** Supporting sentence under the tagline. */
  blurb: string;
  /** Pinned strip at the bottom of the card, for example "Already have an account? Sign in". */
  footer: ReactNode;
  children: ReactNode;
}

/**
 * The split-screen layout used by the Impact Driver sign in and sign up screens:
 * brand panel on the left (desktop only), white card on the right. On a phone the card is the whole page
 * and the logo sits in a bar at the top.
 */
export function AuthShell({ tagline, blurb, footer, children }: AuthShellProps) {
  return (
    <div className="relative isolate flex min-h-dvh bg-white lg:h-dvh lg:overflow-hidden lg:bg-primary-700">
      {/* Backdrop: patterned artwork under a solid navy overlay. Decorative. */}
      <Image
        src="/images/auth-pattern.png"
        alt=""
        fill
        priority
        sizes="100vw"
        className="-z-20 hidden object-cover lg:block"
      />
      <div aria-hidden="true" className="absolute inset-0 -z-10 hidden bg-primary-700/60 lg:block" />

      {/* Brand panel */}
      <div className="hidden flex-col justify-between px-10 py-8 text-white lg:flex lg:w-11/20">
        <Image src="/images/logo-light.png" alt="Impact Driver" width={150} height={40} priority className="h-10 w-auto self-start" style={{ width: "auto" }} />
        <div className="max-w-md pb-10">
          <p className="mb-4 text-4xl font-semibold leading-tight">{tagline}</p>
          <p className="text-base leading-relaxed text-white/90">{blurb}</p>
        </div>
      </div>

      {/* Form side */}
      <div className="relative flex w-full flex-col lg:w-9/20 lg:items-center lg:justify-center lg:p-8">
        <div className="flex items-center border-b border-gray-200 bg-white px-5 py-3 lg:hidden">
          <Image src="/images/logo-dark.png" alt="Impact Driver" width={128} height={32} priority className="h-8 w-auto" style={{ width: "auto" }} />
        </div>

        <main className="flex w-full flex-1 flex-col overflow-hidden bg-white lg:max-h-full lg:max-w-xl lg:flex-none lg:rounded-3xl lg:shadow-xl">
          <div className="scrollbar-page flex-1 overflow-y-auto px-5 py-8 sm:px-8 lg:px-12">{children}</div>
          <div className="shrink-0 border-t border-gray-200 bg-gray-50 px-5 py-4 text-center text-base text-gray-700">
            {footer}
          </div>
        </main>
      </div>
    </div>
  );
}

/** Shown while a route's client code loads. Matches the final card so the page does not jump. */
export function AuthSkeleton() {
  return (
    <AuthShell tagline="JV Tool" blurb="Loading." footer={<span className="block h-6" />}>
      <div className="animate-pulse motion-reduce:animate-none" role="status" aria-label="Loading">
        <div className="mb-3 h-4 w-28 rounded bg-gray-200" />
        <div className="mb-8 h-8 w-3/4 rounded bg-gray-200" />
        <div className="space-y-5">
          <div className="h-11 rounded-lg bg-gray-200" />
          <div className="h-11 rounded-lg bg-gray-200" />
          <div className="h-12 rounded-lg bg-gray-200" />
        </div>
      </div>
    </AuthShell>
  );
}
