"use client";

import { listClientReports, listProjects, type ClientReport, type ProjectSummary } from "@/lib/jv";
import { hasRole, useMe } from "./MeContext";
import { formatDate, PageHeading, Panel } from "./parts";
import { Loaded, useResource } from "./resource";

const load = async (token: string): Promise<{ reports: ClientReport[]; projects: ProjectSummary[] }> => {
  const [reports, projects] = await Promise.all([listClientReports(token), listProjects(token)]);
  return { reports, projects };
};

/** Finished, co-signed reports for the signed-in client executive. Nothing else is ever listed here. */
export function Reports() {
  const { me } = useMe();
  const [res, reload] = useResource(load);

  if (!hasRole(me, "client_executive")) {
    return (
      <>
        <PageHeading title="Reports" />
        <p className="text-base text-gray-700">Reports are shown to client executives once they are co-signed.</p>
      </>
    );
  }

  return (
    <>
      <PageHeading title="Reports">Finished reports for {me.clientName ?? "your organisation"}, co-signed by Impact Driver and Uptonville.</PageHeading>
      <Loaded
        resource={res}
        reload={reload}
        empty={(d) =>
          d.reports.length === 0 ? (
            <>
              <p className="font-semibold text-gray-900">No finished reports yet</p>
              <p className="mt-1">A report appears here after it has been validated and co-signed.</p>
            </>
          ) : null
        }
      >
        {(d) => (
          <Panel title="Co-signed reports">
            <ul className="divide-y divide-gray-200">
              {d.reports.map((r) => {
                const project = d.projects.find((p) => p.id === r.project_id);
                return (
                  <li key={r.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-5 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-base font-semibold text-gray-900">{project?.title ?? "Project report"}</p>
                      <p className="truncate text-sm text-gray-700">
                        {project?.reference_code ? `${project.reference_code}, ` : ""}co-signed {formatDate(r.cosigned_at)}
                      </p>
                    </div>
                    <span className="rounded-lg bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-900">{r.status === "delivered" ? "Delivered" : "Co-signed"}</span>
                  </li>
                );
              })}
            </ul>
          </Panel>
        )}
      </Loaded>
    </>
  );
}
