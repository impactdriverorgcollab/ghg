"use client";

import { useCallback, useState } from "react";
import { Loaded, useResource } from "@/components/dashboard/resource";
import { ghg } from "@/lib/ghg";
import { getToken } from "@/lib/session";
import { Card, FileButton } from "./ui";

/** Every approval keeps a sealed copy. Here they can be listed, downloaded as NUPRC's Excel, and re-checked against their fingerprint. */
export function VersionsCard({ companyId, year, quarter, refreshKey }: { companyId: string; year: number; quarter: number; refreshKey: string }) {
  const load = useCallback((t: string) => ghg.versions(t, companyId, year, quarter).then((rows) => ({ rows, refreshKey })), [companyId, year, quarter, refreshKey]);
  const [res, reload] = useResource(load);
  const [checks, setChecks] = useState<Record<number, string>>({});

  async function check(version: number) {
    const token = getToken();
    if (!token) return;
    setChecks((c) => ({ ...c, [version]: "Checking" }));
    try {
      const r = await ghg.verifyVersion(token, companyId, year, quarter, version);
      setChecks((c) => ({ ...c, [version]: r.intact ? "Intact: it matches the fingerprint taken when it was approved." : "NOT INTACT: it no longer matches its fingerprint. Tell the administrator." }));
    } catch (e) {
      setChecks((c) => ({ ...c, [version]: e instanceof Error ? e.message : "Something went wrong. Try again." }));
    }
  }

  return (
    <Card title="Previous versions" hint="Each approval keeps a sealed copy that cannot be changed. Reopening and approving again adds a new version beside the old one.">
      <Loaded resource={res} reload={reload} empty={(d) => (d.rows.length === 0 ? "Nothing has been approved for this quarter yet." : null)}>
        {(d) => (
          <ul className="divide-y divide-gray-200">
            {d.rows.map((v) => (
              <li key={v.version} className="py-4 first:pt-0 last:pb-0">
                <p className="text-base font-semibold text-gray-900">Version {v.version}</p>
                <p className="text-sm text-gray-700">
                  Approved {new Date(v.created_at).toLocaleString("en-GB")} by {v.approved_by_name ?? "unknown"}. Prepared by {v.prepared_by ?? "unknown"}, reviewed by {v.reviewed_by ?? "unknown"}. {v.rows} monthly {v.rows === 1 ? "row" : "rows"}. Fingerprint {v.content_hash.slice(0, 12)}.
                </p>
                <div className="mt-2 flex flex-wrap items-start gap-3">
                  <div className="w-full sm:w-56"><FileButton path={`/companies/${companyId}/quarters/${year}/${quarter}/versions/${v.version}/excel`} label="Download this Excel" /></div>
                  <div className="w-full sm:w-56">
                    <button type="button" onClick={() => check(v.version)} className="flex h-12 w-full items-center justify-center rounded-lg border border-gray-500 bg-white text-base font-semibold text-gray-900 hover:bg-gray-100">Check it is unchanged</button>
                  </div>
                </div>
                {checks[v.version] && <p role="status" className={`mt-2 text-base ${checks[v.version].startsWith("NOT") ? "font-semibold text-red-800" : "text-gray-900"}`}>{checks[v.version]}</p>}
              </li>
            ))}
          </ul>
        )}
      </Loaded>
      <button type="button" onClick={reload} className="mt-3 min-h-11 text-sm underline underline-offset-2">Refresh the list</button>
    </Card>
  );
}
