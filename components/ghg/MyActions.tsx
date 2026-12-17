"use client";

import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { Loaded, useResource } from "@/components/dashboard/resource";
import { myActionsApi, type MyAction } from "@/lib/ghg";
import { useGhg } from "./GhgContext";
import { Card } from "./ui";

/** What is waiting on you, across every company you work with. Shown only when there is something. */
export function MyActions() {
  const router = useRouter();
  const { setCompanyId } = useGhg();
  const load = useCallback((t: string) => myActionsApi.list(t), []);
  const [res, reload] = useResource(load);
  const [kept, setKept] = useState<MyAction[] | null>(null);
  if (res.kind === "ok" && kept !== res.data) setKept(res.data);
  const items = res.kind === "ok" ? res.data : kept;
  if (res.kind === "error" || (items && items.length === 0)) return null;
  const show = (list: MyAction[]) => (
    <Card title={`Needs your attention (${list.length})`}>
      <ul className="divide-y divide-gray-200">
        {list.map((a, i) => (
          <li key={`${a.companyId}-${a.kind}-${i}`}>
            <button type="button" onClick={() => { setCompanyId(a.companyId); router.push(a.path); }} className="flex min-h-11 w-full flex-col gap-0.5 py-3 text-left hover:bg-gray-50">
              <span className="break-words text-base font-semibold text-gray-900">{a.title}</span>
              <span className="break-words text-sm text-gray-700">{a.company}{a.detail ? `. ${a.detail}` : ""}</span>
            </button>
          </li>
        ))}
      </ul>
    </Card>
  );
  return items ? show(items) : <Loaded resource={res} reload={reload}>{show}</Loaded>;
}
