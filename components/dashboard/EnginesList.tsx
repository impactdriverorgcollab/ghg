"use client";

import Link from "next/link";
import { ArrowLeftIcon } from "@/components/ui/icons";
import { engines, type FrameworkOverview } from "@/lib/jv";
import { InternalOnly } from "./InternalOnly";
import { CoverageBar } from "./parts";
import { Loaded, useResource } from "./resource";

const load = (t: string) => engines.overview(t);

/** All eight engines, each with how many projects have fed it. Opening one lists those projects. */
export function EnginesList() {
  const [res, reload] = useResource(load);
  return (
    <InternalOnly>
      <Link href="/dashboard" className="mb-6 inline-flex min-h-11 items-center gap-2 text-base text-gray-900 underline-offset-4 hover:underline">
        <ArrowLeftIcon className="size-5" />
        Back to Dashboard
      </Link>
      <p className="text-sm text-gray-700">Impact Intelligence Framework</p>
      <h1 className="mt-1 text-3xl font-semibold tracking-tight text-gray-900">Platform Engines</h1>
      <p className="mb-8 mt-2 max-w-2xl text-lg text-gray-700">
        Eight knowledge engines built cumulatively from extracted project data. Each engine grows more precise as more projects are digitised and extracted.
      </p>

      <Loaded resource={res} reload={reload}>
        {(d: FrameworkOverview) => (
          <ul className="space-y-4">
            {d.engines.map((e) => (
              <li key={e.code}>
                <Link
                  href={`/dashboard/engines/${e.code}`}
                  className="block rounded-lg bg-white p-5 transition-colors hover:bg-gray-50 active:bg-gray-100 sm:p-6"
                  aria-label={`${e.name}, ${e.contributors} of ${e.totalProjects} projects. Open.`}
                >
                  <p className="text-base font-semibold text-gray-900">{e.name}</p>
                  <p className="mb-4 mt-1 text-sm text-gray-700">{e.function}</p>
                  <CoverageBar name="Projects contributed" count={e.contributors} total={e.totalProjects} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Loaded>
    </InternalOnly>
  );
}
