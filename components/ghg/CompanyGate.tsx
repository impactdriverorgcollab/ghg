"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useGhg } from "./GhgContext";

/**
 * Every operator screen works on one operator company. If there is none to show, the administrator is pointed to the
 * administrator area to add one, and everybody else is told who to ask.
 */
export function CompanyGate({ children }: { children: (companyId: string) => ReactNode }) {
  const { state, company } = useGhg();
  if (state.kind !== "ready") return null;
  if (company) return <>{children(company.id)}</>;
  if (state.access.isAdmin) {
    return (
      <section className="max-w-xl space-y-3">
        <h1 className="text-2xl font-semibold tracking-tight text-gray-900">No operator yet</h1>
        <p className="text-base text-gray-700">
          This is the operator workspace, where an operator&apos;s own people do their work, and there is no operator to show yet. Add one in the administrator area first.
        </p>
        <Link href="/ghg/admin/operators" className="inline-flex min-h-11 items-center rounded-lg bg-primary-900 px-4 text-base font-semibold text-white hover:bg-primary-850">
          Add an operator
        </Link>
      </section>
    );
  }
  return (
    <section className="max-w-xl space-y-3">
      <h1 className="text-2xl font-semibold tracking-tight text-gray-900">No company yet</h1>
      <p className="text-base text-gray-700">There is no operator company for your account. Ask your administrator to set one up.</p>
    </section>
  );
}
