"use client";

import Link from "next/link";
import { useCallback } from "react";
import { Loaded, useResource } from "@/components/dashboard/resource";
import { ghg, GHG_ROLE_LABELS, type GhgRole } from "@/lib/ghg";
import { CompanyGate } from "./CompanyGate";
import { useGhg } from "./GhgContext";
import { Card, PageTitle } from "./ui";

const ROLE_HELP: Record<string, string> = {
  data_entry: "Enters and corrects data, and asks for review.",
  reviewer: "Reviews a quarter someone else prepared.",
  approver: "Approves a reviewed quarter, waives findings, records that it was sent.",
  read_only: "Can look, cannot change anything.",
};

/** Who can do what in this company. The GHG administrator invites people and removes access. */
export function People() {
  return <CompanyGate>{(companyId) => <Inner companyId={companyId} />}</CompanyGate>;
}

function Inner({ companyId }: { companyId: string }) {
  const { company, state } = useGhg();
  const isAdmin = state.kind === "ready" && state.access.isAdmin;
  const load = useCallback((t: string) => ghg.people(t, companyId), [companyId]);
  const [res, reload] = useResource(load);

  return (
    <div>
      <PageTitle eyebrow={company?.name} title="People and roles">
        Review and approval need different people. A quarter is prepared by one person, reviewed by a second and approved by a third.
      </PageTitle>
      <Card title="Who has access">
        <Loaded resource={res} reload={reload} empty={(d) => (d.length === 0 ? "Nobody has a role in this company yet." : null)}>
          {(rows) => (
            <ul className="divide-y divide-gray-200">
              {rows.map((p) => (
                <li key={p.id} className="flex flex-wrap items-baseline justify-between gap-2 py-3 first:pt-0 last:pb-0">
                  <p className="min-w-0 break-words text-base text-gray-900">{p.email}{p.is_me ? " (you)" : ""}</p>
                  <p className="text-base text-gray-700">{GHG_ROLE_LABELS[p.role]}</p>
                </li>
              ))}
            </ul>
          )}
        </Loaded>
        <dl className="mt-4 space-y-1 text-sm text-gray-700">
          {Object.entries(ROLE_HELP).map(([k, v]) => (
            <div key={k}><dt className="inline font-semibold">{GHG_ROLE_LABELS[k as GhgRole]}: </dt><dd className="inline">{v}</dd></div>
          ))}
        </dl>
        <p className="mt-4 text-base text-gray-700">
          {isAdmin ? (
            <>To add or remove someone, go to <Link href="/ghg/admin/people" className="font-semibold underline underline-offset-2">Access and invitations</Link>.</>
          ) : (
            "To add or remove someone, ask the GHG administrator."
          )}
        </p>
      </Card>
    </div>
  );
}
