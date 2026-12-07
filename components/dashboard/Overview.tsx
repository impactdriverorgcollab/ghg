"use client";

import Link from "next/link";
import { BuildingIcon } from "@/components/ui/icons";
import { listProjects, ROLE_LABELS, STATUS_LABELS, type Me, type ProjectStatus, type ProjectSummary } from "@/lib/jv";
import { useMe } from "./MeContext";
import { FrameworkOverview } from "./FrameworkOverview";
import { NoAccess } from "./NoAccess";
import { formatDate, PageHeading, Panel, StatusChip, Tile } from "./parts";
import { Loaded, useResource } from "./resource";

const IN_PROGRESS: ProjectStatus[] = ["draft", "submitted", "in_review", "returned"];
const REVIEWED: ProjectStatus[] = ["reviewed", "signed_off"];
const DONE: ProjectStatus[] = ["complete", "merged"];
const STATUS_ORDER: ProjectStatus[] = ["draft", "submitted", "in_review", "returned", "reviewed", "signed_off", "complete", "merged"];

const count = (rows: ProjectSummary[], statuses: ProjectStatus[]) => rows.filter((p) => statuses.includes(p.status)).length;

/** Where sign in lands: who you are here, where your projects stand, and what changed last. */
export function Overview() {
  const { me } = useMe();
  if (me.roles.length === 0) {
    return <NoAccess me={me} />;
  }
  // The Impact Driver and Uptonville team land on the framework dashboard; client accounts keep the project overview.
  if (me.internal) return <FrameworkOverview />;
  return <WithAccess me={me} />;
}

function WithAccess({ me }: { me: Me }) {
  const [res, reload] = useResource(listProjects);
  const organisation = me.clientName ?? "Impact Driver and Uptonville";

  return (
    <div className="space-y-6">
      <PageHeading title="Dashboard">Where your projects stand in the JV Tool.</PageHeading>

      {me.justGranted.length > 0 && (
        <p role="status" className="rounded-lg bg-emerald-50 px-4 py-3 text-base text-emerald-900">
          Your invitation was applied. Your access is now active.
        </p>
      )}

      <section aria-label="Your account" className="flex flex-wrap items-center gap-x-6 gap-y-3 rounded-lg bg-primary-900 px-5 py-4">
        <div className="flex items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary-700 text-primary-500">
            <BuildingIcon className="size-5" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-widest text-primary-300">{me.internal ? "Team" : "Your organisation"}</p>
            <p className="truncate text-base font-semibold text-primary-50">{organisation}</p>
          </div>
        </div>
        <ul className="flex flex-wrap gap-2" aria-label="Your roles">
          {me.roles.map((r) => (
            <li key={r} className="rounded-lg bg-primary-700 px-3 py-1 text-sm font-semibold text-primary-50">
              {ROLE_LABELS[r] ?? r}
            </li>
          ))}
        </ul>
      </section>

      <Loaded
        resource={res}
        reload={reload}
        empty={(rows) =>
          rows.length === 0 ? (
            <>
              <p className="font-semibold text-gray-900">No projects yet</p>
              <p className="mt-1">Projects appear here once they are created and submitted. Creating a project from this screen is not built yet.</p>
            </>
          ) : null
        }
      >
        {(rows) => (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Tile label="Projects" value={rows.length} note="all projects you can see" />
              <Tile label="In progress" value={count(rows, IN_PROGRESS)} note="draft, submitted, in review or returned" />
              <Tile label="Reviewed" value={count(rows, REVIEWED)} note="reviewed or signed off" />
              <Tile label="Complete" value={count(rows, DONE)} note="complete or merged into the engines" />
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
              <div className="lg:col-span-3">
                <Panel
                  eyebrow="Latest"
                  title="Recent projects"
                  right={
                    <Link href="/dashboard/projects" className="inline-flex min-h-11 items-center text-sm font-semibold text-primary-700 underline-offset-4 hover:underline">
                      View all projects
                    </Link>
                  }
                >
                  <ul className="divide-y divide-gray-200">
                    {rows.slice(0, 5).map((p) => (
                      <li key={p.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-5 py-3">
                        <div className="min-w-0">
                          <p className="truncate text-base font-semibold text-gray-900">{p.title}</p>
                          <p className="truncate text-sm text-gray-700">
                            {p.reference_code}
                            {p.updated_at ? `, updated ${formatDate(p.updated_at)}` : ""}
                          </p>
                        </div>
                        <StatusChip status={p.status} />
                      </li>
                    ))}
                  </ul>
                </Panel>
              </div>

              <div className="lg:col-span-2">
                <Panel eyebrow="Pipeline" title="Project status">
                  <ul className="space-y-3 px-5 py-4">
                    {STATUS_ORDER.map((s) => {
                      const n = rows.filter((p) => p.status === s).length;
                      const pct = rows.length ? Math.round((n / rows.length) * 100) : 0;
                      return (
                        <li key={s}>
                          <div className="mb-1 flex items-baseline justify-between text-sm">
                            <span className="text-gray-900">{STATUS_LABELS[s]}</span>
                            <span className="tabular-nums text-gray-700">{n}</span>
                          </div>
                          <div className="h-2 rounded-full bg-gray-100" role="presentation">
                            <div className="h-2 rounded-full bg-primary-600" style={{ width: `${pct}%` }} />
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </Panel>
              </div>
            </div>
          </>
        )}
      </Loaded>
    </div>
  );
}
