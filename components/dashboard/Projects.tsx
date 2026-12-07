"use client";

import { useState } from "react";
import { SelectField } from "@/components/ui/form";
import { listProjects, STATUS_LABELS, type ProjectStatus } from "@/lib/jv";
import { useMe } from "./MeContext";
import { formatDate, PageHeading, StatusChip } from "./parts";
import { Loaded, useResource } from "./resource";

const fmtType = (v?: string | null) => (v ? v.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase()) : "Not set");

export function Projects() {
  const { me } = useMe();
  const [res, reload] = useResource(listProjects);
  const [status, setStatus] = useState<ProjectStatus | "all">("all");

  if (me.roles.length === 0) {
    return (
      <>
        <PageHeading title="Projects" />
        <p className="text-base text-gray-700">You need a role before you can see projects. Request access from the dashboard.</p>
      </>
    );
  }

  return (
    <>
      <PageHeading title="Projects">{me.internal ? "Reference projects and client projects." : `Projects for ${me.clientName ?? "your organisation"}.`}</PageHeading>
      <Loaded
        resource={res}
        reload={reload}
        empty={(rows) =>
          rows.length === 0 ? (
            <>
              <p className="font-semibold text-gray-900">No projects yet</p>
              <p className="mt-1">Projects appear here once they are created. Creating a project from this screen is not built yet.</p>
            </>
          ) : null
        }
      >
        {(rows) => {
          const shown = status === "all" ? rows : rows.filter((p) => p.status === status);
          return (
            <>
              <div className="mb-4 max-w-xs">
                <SelectField label="Show" name="status" value={status} onChange={(e) => setStatus(e.target.value as ProjectStatus | "all")}>
                  <option value="all">All statuses ({rows.length})</option>
                  {(Object.keys(STATUS_LABELS) as ProjectStatus[]).map((s) => (
                    <option key={s} value={s}>
                      {STATUS_LABELS[s]} ({rows.filter((p) => p.status === s).length})
                    </option>
                  ))}
                </SelectField>
              </div>
              {shown.length === 0 ? (
                <p className="rounded-lg bg-white p-5 text-base text-gray-700">No projects have the status {STATUS_LABELS[status as ProjectStatus]}.</p>
              ) : (
                <div className="overflow-x-auto rounded-lg bg-white">
                  <table className="w-full min-w-xl text-left">
                    <caption className="sr-only">Projects</caption>
                    <thead className="border-b border-gray-200 bg-canvas">
                      <tr>
                        <th scope="col" className="px-5 py-3 text-xs font-semibold uppercase tracking-widest text-primary-600">Reference</th>
                        <th scope="col" className="px-5 py-3 text-xs font-semibold uppercase tracking-widest text-primary-600">Title</th>
                        {me.internal && <th scope="col" className="px-5 py-3 text-xs font-semibold uppercase tracking-widest text-primary-600">Type</th>}
                        <th scope="col" className="px-5 py-3 text-xs font-semibold uppercase tracking-widest text-primary-600">Status</th>
                        {me.internal && <th scope="col" className="px-5 py-3 text-xs font-semibold uppercase tracking-widest text-primary-600">Updated</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                      {shown.map((p) => (
                        <tr key={p.id}>
                          <td className="whitespace-nowrap px-5 py-3 text-sm tabular-nums text-gray-700">{p.reference_code}</td>
                          <td className="min-w-56 px-5 py-3 text-base font-semibold text-gray-900">{p.title}</td>
                          {me.internal && <td className="px-5 py-3 text-sm text-gray-700">{fmtType(p.project_type)}</td>}
                          <td className="px-5 py-3">
                            <StatusChip status={p.status} />
                          </td>
                          {me.internal && <td className="whitespace-nowrap px-5 py-3 text-sm text-gray-700">{formatDate(p.updated_at)}</td>}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          );
        }}
      </Loaded>
    </>
  );
}
