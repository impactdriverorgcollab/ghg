"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback } from "react";
import { ArrowLeftIcon } from "@/components/ui/icons";
import { engines, STATUS_LABELS, type EngineContributors } from "@/lib/jv";
import { InternalOnly } from "./InternalOnly";
import { Loaded, useResource } from "./resource";

/** One engine: what it does, and which projects fed it, each with the most valuable insight written in Section K. */
export function EngineDetail() {
  const { code } = useParams<{ code: string }>();
  const load = useCallback((t: string) => engines.contributors(t, code), [code]);
  const [res, reload] = useResource(load);

  return (
    <InternalOnly>
      <Link href="/dashboard/engines" className="mb-6 inline-flex min-h-11 items-center gap-2 text-base text-gray-900 underline-offset-4 hover:underline">
        <ArrowLeftIcon className="size-5" />
        Back to Engines
      </Link>

      <Loaded resource={res} reload={reload}>
        {(d: EngineContributors) => (
          <>
            <h1 className="text-3xl font-semibold tracking-tight text-gray-900">{d.name}</h1>
            <p className="mt-2 max-w-2xl text-lg text-gray-700">{d.function}</p>
            <p className="mb-8 mt-3 text-base text-gray-900">
              {d.contributors} of {d.totalProjects} projects have contributed to this engine.
            </p>

            {d.projects.length === 0 ? (
              <p className="rounded-lg bg-white p-5 text-base text-gray-700">No project has ticked this engine in Section K yet.</p>
            ) : (
              <div className="overflow-x-auto rounded-lg bg-white">
                <table className="w-full min-w-xl text-left text-base">
                  <caption className="sr-only">Projects that contributed to {d.name}</caption>
                  <thead>
                    <tr className="border-b border-gray-200 text-sm text-gray-700">
                      <th scope="col" className="px-5 py-3 font-normal">Project</th>
                      <th scope="col" className="px-5 py-3 font-normal">Most valuable insight</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {d.projects.map((p) => (
                      <tr key={p.id} className="align-top">
                        <td className="w-2/5 px-5 py-4">
                          <p className="text-gray-900">{p.title}</p>
                          <p className="mt-0.5 text-sm text-gray-700">
                            {p.reference_code} · {STATUS_LABELS[p.status] ?? p.status}
                          </p>
                        </td>
                        <td className="px-5 py-4 text-gray-900">
                          {p.insight ? p.insight : <span className="text-gray-600">No insight written yet</span>}
                          {p.partial && <span className="ml-2 rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-900">Partly</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </Loaded>
    </InternalOnly>
  );
}
