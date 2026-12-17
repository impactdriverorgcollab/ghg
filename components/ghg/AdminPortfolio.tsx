"use client";

import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Loaded, useResource } from "@/components/dashboard/resource";
import { SelectField, TextField } from "@/components/ui/form";
import { PLAN_LABELS, portfolioApi, type Portfolio, type PortfolioRow } from "@/lib/ghg";
import { useGhg } from "./GhgContext";
import { Card, defaultQuarter, PageTitle, QuarterPicker, Tile } from "./ui";

const STATUS: Record<string, string> = { not_started: "Not started", in_progress: "In progress", in_review: "Waiting for review", reviewed: "Waiting for approval", ready: "Approved", submitted: "Submitted", certificate_received: "Certificate received" };
const n0 = (n: number | null) => (n === null ? "Not provided" : n.toLocaleString("en-GB", { maximumFractionDigits: 0 }));
const change = (p: number | null) => (p === null ? "Not shown" : p === 0 ? "No change" : `${p > 0 ? "Up" : "Down"} ${Math.abs(p).toLocaleString("en-GB", { maximumFractionDigits: 1 })}%`);
type Sort = "name" | "total" | "status" | "ends";

/** For Impact Driver staff: every company on one screen for a quarter, what needs attention, and a list to download. */
export function AdminPortfolio() {
  const { state } = useGhg();
  if (state.kind !== "ready") return null;
  if (!state.access.isAdmin) {
    return (
      <section className="max-w-xl space-y-3">
        <h1 className="text-2xl font-semibold tracking-tight text-gray-900">This part is for the administrator</h1>
        <p className="text-base text-gray-700">Only the GHG administrator can see all companies together.</p>
      </section>
    );
  }
  return <Inner />;
}

function Inner() {
  const [{ year, quarter }, setPeriod] = useState(defaultQuarter);
  const load = useCallback((t: string) => portfolioApi.get(t, year, quarter), [year, quarter]);
  const [res, reload] = useResource(load);
  const [kept, setKept] = useState<Portfolio | null>(null);
  if (res.kind === "ok" && kept !== res.data) setKept(res.data);
  const data = res.kind === "ok" ? res.data : kept;
  const show = (d: Portfolio) => <Body d={d} />;
  return (
    <div>
      <PageTitle eyebrow="Administration" title="All companies">
        Where every company stands for a quarter. Nothing here is changed by looking. A company is only added to the total when it has data and no gas is missing.
      </PageTitle>
      <QuarterPicker year={year} quarter={quarter} onChange={(y, q) => setPeriod({ year: y, quarter: q })} />
      {data && res.kind !== "error" ? show(data) : <Loaded resource={res} reload={reload}>{show}</Loaded>}
    </div>
  );
}

function csv(d: Portfolio) {
  const cell = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const head = ["Company", "Plan", "Verified", "Status", "Emissions (tCO2e)", "Same quarter last year (tCO2e)", "Change (%)", "Rows entered", "Rows with a gas missing", "Checks failing", "Evidence files", "Facilities", "People", "Subscription ends"];
  const rows = d.companies.map((r) => [r.name, PLAN_LABELS[r.plan], r.verified ? "Yes" : "No", STATUS[r.status] ?? r.status, r.total ?? "", r.sameQuarterLastYear ?? "", r.changePct === null ? "" : r.changePct.toFixed(1), r.rowsEntered, r.incompleteRows, r.checksFailing, r.evidenceFiles, r.facilities, r.people, r.subscription?.endsOn ?? ""]);
  return [head, ...rows].map((r) => r.map(cell).join(",")).join("\n");
}

function Body({ d }: { d: Portfolio }) {
  const router = useRouter();
  const { setCompanyId } = useGhg();
  const [find, setFind] = useState("");
  const [sort, setSort] = useState<Sort>("name");
  const list = useMemo(() => {
    const f = find.trim().toLowerCase();
    const rows = d.companies.filter((r) => !f || r.name.toLowerCase().includes(f) || r.abbreviation.toLowerCase().includes(f));
    const by: Record<Sort, (a: PortfolioRow, b: PortfolioRow) => number> = {
      name: (a, b) => a.name.localeCompare(b.name),
      total: (a, b) => (b.total ?? -1) - (a.total ?? -1),
      status: (a, b) => a.status.localeCompare(b.status) || a.name.localeCompare(b.name),
      ends: (a, b) => (a.subscription?.daysLeft ?? 1e9) - (b.subscription?.daysLeft ?? 1e9),
    };
    return [...rows].sort(by[sort]);
  }, [d.companies, find, sort]);
  const s = d.summary;
  function download() {
    const blob = new Blob([csv(d)], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `GHG_all_companies_${d.year}_Q${d.quarter}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }
  return (
    <>
      <div className="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Tile label="Companies" value={s.companies} note={`${s.verified} verified, ${s.facilities} facilities`} />
        <Tile label="Approved this quarter" value={`${s.approved} of ${s.companies}`} note={Object.entries(s.byStatus).map(([k, v]) => `${v} ${(STATUS[k] ?? k).toLowerCase()}`).join(", ")} />
        <Tile label="Reported emissions" value={n0(s.total)} note={`tonnes CO2e from ${s.companiesCounted} ${s.companiesCounted === 1 ? "company" : "companies"}. ${s.companiesLeftOut} left out (no data, or a gas missing).`} />
        <Tile label="By plan" value={Object.keys(s.byPlan).length} note={Object.entries(s.byPlan).map(([k, v]) => `${v} ${PLAN_LABELS[k as PortfolioRow["plan"]] ?? k}`).join(", ")} />
      </div>
      <p className="mb-4 text-sm text-gray-700">{s.note}</p>
      <Card title={`Needs attention (${d.attention.length})`}>
        {d.attention.length === 0 ? <p className="text-base text-gray-700">Nothing needs attention.</p> : (
          <ul className="divide-y divide-gray-200">
            {d.attention.slice(0, 30).map((a, i) => (
              <li key={i} className="py-2 first:pt-0 last:pb-0 text-base text-gray-900">{a.company && <strong>{a.company}: </strong>}{a.text}</li>
            ))}
          </ul>
        )}
        {d.attention.length > 30 && <p className="mt-3 text-sm text-gray-700">And {d.attention.length - 30} more. The list below shows each company.</p>}
      </Card>
      <Card title="Companies">
        <div className="mb-4 grid max-w-3xl grid-cols-1 gap-4 sm:grid-cols-3">
          <TextField label="Find a company" name="pfFind" optional value={find} onChange={(e) => setFind(e.target.value)} />
          <SelectField label="Sort by" name="pfSort" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
            <option value="name">Name</option>
            <option value="total">Emissions, largest first</option>
            <option value="status">Status</option>
            <option value="ends">Subscription ending soonest</option>
          </SelectField>
          <div className="flex items-end"><button type="button" onClick={download} className="min-h-12 w-full rounded-lg border border-gray-500 bg-white px-4 text-base font-semibold text-gray-900 hover:bg-gray-100">Download as CSV</button></div>
        </div>
        <div tabIndex={0} className="overflow-x-auto focus-visible:outline-2 focus-visible:outline-primary-700">
          <table className="w-full min-w-3xl text-left text-base">
            <thead>
              <tr>{["Company", "Status", "Emissions (t)", "Against last year", "Gaps", "Subscription", "Open"].map((h) => <th key={h} scope="col" className="px-3 py-2 text-sm font-semibold text-gray-700">{h === "Open" ? <span className="sr-only">Open the company</span> : h}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {list.slice(0, 100).map((r) => (
                <tr key={r.id}>
                  <td className="px-3 py-2 align-top text-gray-900"><span className="block break-words font-semibold">{r.name}</span><span className="text-sm text-gray-700">{PLAN_LABELS[r.plan]}{r.verified ? "" : ", not verified"}, {r.facilities} {r.facilities === 1 ? "facility" : "facilities"}</span></td>
                  <td className="px-3 py-2 align-top text-gray-900">{STATUS[r.status] ?? r.status}</td>
                  <td className="px-3 py-2 align-top tabular-nums text-gray-900">{r.rowsEntered === 0 ? "No data" : n0(r.total)}{r.incompleteRows > 0 && <span className="block text-sm text-gray-700">{r.incompleteRows} {r.incompleteRows === 1 ? "row" : "rows"} with a gas missing</span>}</td>
                  <td className="px-3 py-2 align-top text-gray-900">{change(r.changePct)}</td>
                  <td className="px-3 py-2 align-top text-gray-900">{r.checksFailing > 0 ? `${r.checksFailing} ${r.checksFailing === 1 ? "check needs" : "checks need"} attention` : r.rowsEntered === 0 ? "" : "None"}</td>
                  <td className="px-3 py-2 align-top text-gray-900">{r.subscription ? (r.subscription.daysLeft >= 0 ? `${r.subscription.assets} ${r.subscription.assets === 1 ? "unit" : "units"}, ends ${r.subscription.endsOn}` : `Ended ${r.subscription.endsOn}`) : "None"}</td>
                  <td className="px-3 py-2 align-top"><button type="button" onClick={() => { setCompanyId(r.id); router.push("/ghg"); }} className="min-h-11 text-sm underline underline-offset-2">Open</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {list.length === 0 && <p className="mt-3 text-base text-gray-700">No company matches.</p>}
        {list.length > 100 && <p className="mt-3 text-sm text-gray-700">Showing the first 100 of {list.length}. Search to narrow it, or download the CSV for all of them.</p>}
      </Card>
      <p className="text-sm text-gray-700">To change a company&apos;s plan, price or subscription, use <Link href="/ghg/admin/operators" className="underline underline-offset-2">Operators</Link>.</p>
    </>
  );
}
