"use client";

import { useCallback, useState, type ReactNode } from "react";
import { Loaded, useResource } from "@/components/dashboard/resource";
import { Alert, Button } from "@/components/ui/form";
import { benchmarkApi, type PeerBenchmark } from "@/lib/ghg";
import { getToken } from "@/lib/session";
import { CompanyGate } from "./CompanyGate";
import { useGhg } from "./GhgContext";
import { Card, defaultQuarter, PageTitle, QuarterPicker } from "./ui";

const n0 = (n: number | null | undefined) => (n === null || n === undefined ? "Not provided" : n.toLocaleString("en-GB", { maximumFractionDigits: 0 }));
const n1 = (n: number | null | undefined) => (n === null || n === undefined ? "Not provided" : n.toLocaleString("en-GB", { maximumFractionDigits: 1 }));
/** A change in words and a sign, so it never relies on colour. */
const change = (p: number | null) => (p === null ? "Not shown" : p === 0 ? "No change" : `${p > 0 ? "Up" : "Down"} ${Math.abs(p).toLocaleString("en-GB", { maximumFractionDigits: 1 })}%`);

function Table({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  return (
    <div tabIndex={0} className="overflow-x-auto focus-visible:outline-2 focus-visible:outline-primary-700">
      <table className="w-full min-w-xl text-left text-base">
        <thead>
          <tr>{head.map((h) => <th key={h} scope="col" className="px-3 py-2 text-sm font-semibold text-gray-700">{h}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-gray-200">
          {rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} className="px-3 py-2 align-top tabular-nums text-gray-900">{c}</td>)}</tr>)}
        </tbody>
      </table>
    </div>
  );
}

/** How the company is doing against its own past, and, if it agrees, against other companies without anyone being named. */
export function Benchmark() {
  return <CompanyGate>{(companyId) => <Inner companyId={companyId} />}</CompanyGate>;
}

function Inner({ companyId }: { companyId: string }) {
  const { company, state } = useGhg();
  const [{ year, quarter }, setPeriod] = useState(defaultQuarter);
  const load = useCallback((t: string) => benchmarkApi.own(t, companyId, year, quarter), [companyId, year, quarter]);
  const [res, reload] = useResource(load);
  const canConsent = state.kind === "ready" && (state.access.isAdmin || state.access.roles.some((r) => r.companyId === companyId && r.role === "approver"));
  return (
    <div>
      <PageTitle eyebrow={company?.name} title="Benchmarking">
        See how your emissions compare with last year and with the year before. A change is shown only when both periods are fully filled in. Where they are not, the reason is given instead of a number.
      </PageTitle>
      <QuarterPicker year={year} quarter={quarter} onChange={(y, q) => setPeriod({ year: y, quarter: q })} />
      <Loaded resource={res} reload={reload}>
        {(d) => (
          <>
            <Card title="Each quarter against the same quarter a year earlier" hint="Tonnes of CO2e. Intensity is kilograms of CO2e per barrel of oil equivalent, shown only when production is entered for every month.">
              <Table
                head={["Quarter", "Emissions (t)", "A year earlier (t)", "Change", "Intensity (kg/boe)", "Intensity change"]}
                rows={d.quarters.map((q) => [
                  q.label,
                  q.rows === 0 ? "No data" : n0(q.total),
                  q.sameQuarterLastYear && q.sameQuarterLastYear.total > 0 ? n0(q.sameQuarterLastYear.total) : "No data",
                  <span key="c">{change(q.changePct)}{q.note && <span className="mt-1 block text-sm font-normal text-gray-700">{q.note}</span>}</span>,
                  n1(q.intensity),
                  change(q.intensityChangePct),
                ])}
              />
            </Card>
            <Card title="Year by year">
              <Table
                head={["Year", "Months with data", "Emissions (t)", "Change on the year before"]}
                rows={d.years.map((y) => [
                  y.year,
                  `${y.monthsWithData} of 12`,
                  y.monthsWithData === 0 ? "No data" : n0(y.total),
                  <span key="c">{change(y.changePct)}{y.note && <span className="mt-1 block text-sm font-normal text-gray-700">{y.note}</span>}</span>,
                ])}
              />
            </Card>
            <Card title="Facilities, the last twelve months" hint="Against the twelve months before. Largest first.">
              {d.facilities.length === 0 ? (
                <p className="text-base text-gray-700">No facilities yet.</p>
              ) : (
                <Table
                  head={["Facility", "Emissions (t)", "Share", "Change", "Intensity (kg/boe)"]}
                  rows={d.facilities.map((f) => [
                    f.name,
                    f.monthsWithData === 0 ? "No data" : n0(f.total),
                    f.share === null ? "Not shown" : `${n1(f.share)}%`,
                    <span key="c">{change(f.changePct)}{f.note && <span className="mt-1 block text-sm font-normal text-gray-700">{f.note}</span>}</span>,
                    n1(f.intensity),
                  ])}
                />
              )}
            </Card>
          </>
        )}
      </Loaded>
      <Peers companyId={companyId} year={year} quarter={quarter} canConsent={canConsent} />
    </div>
  );
}

const POSITION: Record<string, string> = {
  lower_quarter: "Your intensity is lower than that of three in four of the other companies.",
  middle_half: "Your intensity is within the middle half of the other companies.",
  upper_quarter: "Your intensity is higher than that of three in four of the other companies.",
};

function Peers({ companyId, year, quarter, canConsent }: { companyId: string; year: number; quarter: number; canConsent: boolean }) {
  const load = useCallback((t: string) => benchmarkApi.peers(t, companyId, year, quarter), [companyId, year, quarter]);
  const [res, reload] = useResource(load);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function setConsent(optIn: boolean) {
    const token = getToken();
    if (!token || busy) return;
    setBusy(true);
    setError("");
    try {
      await benchmarkApi.consent(token, companyId, optIn);
      reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Card title="Compared with other companies, without naming anyone" hint="Only companies that choose to take part are in the comparison, and only they see it.">
      <Loaded resource={res} reload={reload}>
        {(p: PeerBenchmark) => (
          <div className="space-y-4">
            {p.available ? (
              <div className="space-y-2">
                <p className="text-base text-gray-900">{POSITION[p.position]}</p>
                <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                  {[
                    ["Your intensity", n1(p.own)],
                    ["Middle of the others", n1(p.median)],
                    ["Middle half starts at", n1(p.p25)],
                    ["Middle half ends at", n1(p.p75)],
                  ].map(([k, v]) => (
                    <div key={k}>
                      <dt className="text-sm text-gray-700">{k}</dt>
                      <dd className="text-2xl font-semibold tabular-nums text-gray-900">{v}</dd>
                    </div>
                  ))}
                </dl>
                <p className="text-sm text-gray-700">Kilograms of CO2e per barrel of oil equivalent, {p.quarter}, against {p.peers} other companies.</p>
              </div>
            ) : (
              <p className="text-base text-gray-900">{p.reason}</p>
            )}
            <p className="text-sm text-gray-700">{p.basisNote}</p>
            {error && <Alert>{error}</Alert>}
            {canConsent ? (
              <div className="max-w-72">
                {p.optIn ? (
                  <Button variant="secondary" loading={busy} loadingLabel="Saving" onClick={() => void setConsent(false)}>Stop taking part</Button>
                ) : (
                  <Button variant="ghg" loading={busy} loadingLabel="Saving" onClick={() => void setConsent(true)}>Take part in the comparison</Button>
                )}
              </div>
            ) : (
              <p className="text-sm text-gray-700">{p.optIn ? "Your company takes part." : "Only an approver of your company can choose to take part."}</p>
            )}
            {p.optIn && <p className="text-sm text-gray-700">Other companies see one middle figure and the range of the middle half. They never see your company&apos;s name or its own figure, and nothing is shown unless at least {p.minPeers} other companies have a figure.</p>}
          </div>
        )}
      </Loaded>
    </Card>
  );
}
