"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/form";
import { CheckIcon } from "@/components/ui/icons";
import { Card, Loaded, useLoad } from "./kit";
import { useUecs } from "./UecsContext";

interface Step { key: string; label: string; hint: string; href: string; done: boolean; optional: boolean; blocked: string | null }
interface Checklist { steps: Step[]; done: number; total: number; complete: boolean; dismissed: boolean }

/** The first-run checklist at the top of the dashboard, for the people who set the organisation up. */
export function OnboardingCard() {
  const { api, can } = useUecs();
  const allowed = can("org.manage", "register.manage");
  const [res, reload] = useLoad(() => (allowed ? api.get<Checklist>("/onboarding") : Promise.resolve(null)), [allowed]);
  const [busy, setBusy] = useState(false);
  if (!allowed) return null;
  async function hide(dismissed: boolean) {
    setBusy(true);
    try {
      await api.put("/onboarding", { dismissed });
      reload();
    } finally {
      setBusy(false);
    }
  }
  return (
    <Loaded resource={res} reload={reload}>
      {(c) => {
        if (!c || c.dismissed) return null;
        const next = c.steps.find((s) => !s.done && !s.optional && !s.blocked);
        return (
          <Card title={c.complete ? "Setup is complete" : `Get started: ${c.done} of ${c.total} steps done`}>
            <div className="mb-4 h-2 overflow-hidden rounded-full bg-gray-200" role="progressbar" aria-valuemin={0} aria-valuemax={c.total} aria-valuenow={c.done} aria-label="Setup progress">
              <div className="h-full bg-primary-700" style={{ width: `${(c.done / c.total) * 100}%` }} />
            </div>
            <ol className="divide-y divide-gray-200">
              {c.steps.map((s) => (
                <li key={s.key} className="flex gap-3 py-3">
                  <span aria-hidden="true" className={`mt-0.5 grid size-6 shrink-0 place-items-center rounded-full ${s.done ? "bg-primary-700 text-white" : "border border-gray-500 bg-white"}`}>
                    {s.done && <CheckIcon className="size-4" />}
                  </span>
                  <div className="min-w-0">
                    <p className="text-base font-semibold text-gray-900">
                      {s.done ? <span className="sr-only">Done: </span> : null}
                      {s.done ? s.label : <Link href={s.href} className="underline underline-offset-2">{s.label}</Link>}
                      {s.optional && <span className="ml-2 text-sm font-normal text-gray-700">Optional</span>}
                      {!s.done && next?.key === s.key && <span className="ml-2 rounded-full bg-amber-50 px-2 py-0.5 text-sm font-semibold text-amber-900">Next</span>}
                    </p>
                    {!s.done && <p className="text-base text-gray-700 sm:text-sm">{s.hint}</p>}
                    {!s.done && s.blocked && <p className="text-base text-amber-900 sm:text-sm">{s.blocked}</p>}
                  </div>
                </li>
              ))}
            </ol>
            <div className="mt-3 max-w-56">
              <Button variant="secondary" onClick={() => hide(true)} loading={busy} loadingLabel="Saving">
                {c.complete ? "Hide this" : "Hide for now"}
              </Button>
            </div>
          </Card>
        );
      }}
    </Loaded>
  );
}

/** In settings: bring the checklist back after it was hidden. */
export function OnboardingToggle() {
  const { api, can } = useUecs();
  const allowed = can("org.manage", "register.manage");
  const [res, reload] = useLoad(() => (allowed ? api.get<Checklist>("/onboarding") : Promise.resolve(null)), [allowed]);
  if (!allowed) return null;
  return (
    <Loaded resource={res} reload={reload}>
      {(c) =>
        c && c.dismissed ? (
          <Card title="Setup checklist" hint="You hid the checklist from the dashboard.">
            <div className="max-w-56">
              <Button variant="secondary" onClick={async () => { await api.put("/onboarding", { dismissed: false }); reload(); }}>Show it again</Button>
            </div>
          </Card>
        ) : null
      }
    </Loaded>
  );
}
