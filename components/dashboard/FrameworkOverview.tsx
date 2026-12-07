"use client";

import Link from "next/link";
import { PlusIcon } from "@/components/ui/icons";
import { engines, ROLE_LABELS, type FrameworkOverview as Data } from "@/lib/jv";
import { getUser } from "@/lib/session";
import { useEffect, useState } from "react";
import { useMe } from "./MeContext";
import { CoverageBar, Figure, StageChip } from "./parts";
import { Loaded, useResource } from "./resource";

const load = (t: string) => engines.overview(t);

/** The home screen for the Impact Driver and Uptonville team: where the extraction stands and how far each engine has grown. */
export function FrameworkOverview() {
  const { me } = useMe();
  const [res, reload] = useResource(load);
  const [first, setFirst] = useState("");
  useEffect(() => {
    // read after mount: the session lives in browser storage
    const id = setTimeout(() => setFirst(getUser()?.firstName ?? ""), 0);
    return () => clearTimeout(id);
  }, []);
  const who = first || ROLE_LABELS[me.roles[0]] || "team";

  return (
    <div className="space-y-10">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight text-gray-900">Impact Intelligence Framework</h1>
        <p className="mt-1 text-lg text-gray-700">Welcome, {who}</p>
      </div>

      <Loaded resource={res} reload={reload}>
        {(d: Data) => (
          <>
            <section aria-labelledby="overview-h">
              <h2 id="overview-h" className="mb-4 text-lg font-semibold text-gray-900">
                Extraction Overview
              </h2>
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                <Figure label="Projects" value={d.projects.total} />
                <Figure label="Signed off" value={d.projects.signedOff} />
                <Figure label="In-interview" value={d.projects.interview} />
                <Figure label="Awaiting Sign-off" value={d.projects.awaitingSignoff} />
              </div>
            </section>

            <section aria-labelledby="attention-h">
              <h2 id="attention-h" className="mb-4 text-lg font-semibold text-gray-900">
                Needs Attention
              </h2>
              {d.needsAttention.length === 0 ? (
                <p className="rounded-lg bg-white p-5 text-base text-gray-700">Nothing is waiting for review or sign-off.</p>
              ) : (
                <ul className="divide-y divide-gray-200 overflow-hidden rounded-lg bg-white">
                  {d.needsAttention.map((p) => (
                    <li key={p.id} className="grid grid-cols-1 items-center gap-x-4 gap-y-1 px-5 py-4 sm:grid-cols-3">
                      <span className="min-w-0 truncate text-base text-gray-900">{p.title}</span>
                      <span className="min-w-0 truncate text-base capitalize text-gray-700 sm:text-center">{p.project_type ?? "No type given"}</span>
                      <span className="sm:text-right">
                        <StageChip stage={p.stage} />
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section aria-labelledby="coverage-h">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <h2 id="coverage-h" className="text-lg font-semibold text-gray-900">
                  Engine Coverage
                </h2>
                <Link
                  href="/dashboard/engines"
                  className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary-900 px-4 text-base font-semibold text-white transition-colors hover:bg-primary-850 active:bg-primary-800"
                >
                  <PlusIcon className="size-5" />
                  View all Engines
                </Link>
              </div>
              <div className="space-y-5 rounded-lg bg-white p-5 sm:p-6">
                {d.engines.map((e) => (
                  <CoverageBar key={e.code} name={e.name} count={e.contributors} total={e.totalProjects} />
                ))}
              </div>
            </section>
          </>
        )}
      </Loaded>
    </div>
  );
}
