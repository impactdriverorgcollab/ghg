"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { SelectField } from "@/components/ui/form";
import { fmt, ghg, GHG_PLATFORM_NAME, type EvidenceOverview, type QuarterSummary } from "@/lib/ghg";
import { CompanyGate } from "./CompanyGate";
import { useGhg } from "./GhgContext";
import { Trends } from "./Trends";
import { Empty, PageTitle, Section, StatusPill, Tile } from "./ui";
import { Loaded, useResource } from "@/components/dashboard/resource";

const MONTH_RANGE = ["January to March", "April to June", "July to September", "October to December"];

/** Where the quarter stands: who has entered what, and what still needs attention. The fuller dashboard arrives in a later phase. */
export function Dashboard() {
  return <CompanyGate>{(companyId) => <Inner companyId={companyId} />}</CompanyGate>;
}

function Inner({ companyId }: { companyId: string }) {
  const { company } = useGhg();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [quarter, setQuarter] = useState(Math.floor(now.getMonth() / 3) + 1);
  const load = useCallback((t: string) => ghg.summary(t, companyId, year, quarter), [companyId, year, quarter]);
  const [res, reload] = useResource(load);

  return (
    <div>
      <PageTitle eyebrow={company?.name} title={`Q${quarter} ${year} GHG emissions inventory`}>{GHG_PLATFORM_NAME} prepares the files. Your responsible officer reviews and signs before anything goes to NUPRC.</PageTitle>

      <div className="mb-6 grid max-w-xl grid-cols-5 gap-4">
        <div className="col-span-3"><SelectField label="Quarter" name="quarter" value={String(quarter)} onChange={(e) => setQuarter(Number(e.target.value))}>
          {[1, 2, 3, 4].map((q) => (
            <option key={q} value={q}>Q{q}: {MONTH_RANGE[q - 1]}</option>
          ))}
        </SelectField></div>
        <div className="col-span-2"><SelectField label="Year" name="year" value={String(year)} onChange={(e) => setYear(Number(e.target.value))}>
          {Array.from({ length: 9 }, (_, i) => 2022 + i).map((y) => (
            <option key={y} value={y}>{y}</option>
          ))}
        </SelectField></div>
      </div>

      <Loaded resource={res} reload={reload} empty={(d) => (d.facilities.length === 0 ? <Empty>No facilities yet. <Link href="/ghg/facilities" className="font-semibold underline underline-offset-2">Add the first facility</Link> to start entering emissions.</Empty> : null)}>
        {(d) => <Body d={d} companyId={companyId} year={year} quarter={quarter} />}
      </Loaded>
    </div>
  );
}

function Body({ d, companyId, year, quarter }: { d: QuarterSummary; companyId: string; year: number; quarter: number }) {
  const rows = d.facilities.reduce((a, f) => a + f.rows, 0);
  const noEvidence = d.facilities.reduce((a, f) => a + f.rows_without_evidence, 0);
  const incomplete = d.facilities.reduce((a, f) => a + f.rows_incomplete, 0);
  const complete = d.facilities.filter((f) => f.status === "complete").length;
  const notStarted = d.facilities.filter((f) => f.status === "not_started");

  const attention: { title: string; text: string }[] = [];
  if (incomplete > 0) attention.push({ title: "Rows with a missing gas", text: `${incomplete} ${incomplete === 1 ? "row has" : "rows have"} a gas not entered, so no total yet.` });
  if (noEvidence > 0) attention.push({ title: "No evidence tag", text: `${noEvidence} ${noEvidence === 1 ? "row has" : "rows have"} no evidence tag. Say how each figure was obtained.` });
  if (notStarted.length > 0) attention.push({ title: "Facilities not started", text: `${notStarted.map((f) => f.name).join(", ")} ${notStarted.length === 1 ? "has" : "have"} no rows this quarter.` });

  return (
    <div className="space-y-10">
      <Section title="Quarter overview" id="overview-h">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Tile label="Facilities complete" value={`${complete} of ${d.facilities.length}`} />
          <Tile label="Total emissions (tCO2e)" value={fmt(d.totalTco2e, 0)} />
          <Tile label="Rows entered" value={rows} />
          <Tile label="Needs a look" value={incomplete + noEvidence} />
        </div>
      </Section>

      <Section title="Needs attention" id="attention-h">
        {attention.length === 0 ? (
          <p className="rounded-lg bg-white p-5 text-base text-gray-700">Nothing to fix right now.</p>
        ) : (
          <ul className="divide-y divide-gray-200 overflow-hidden rounded-lg bg-white">
            {attention.map((a) => (
              <li key={a.title} className="grid grid-cols-1 items-center gap-x-4 gap-y-1 px-5 py-4 sm:grid-cols-3">
                <span className="text-base font-semibold text-gray-900">{a.title}</span>
                <span className="text-base text-gray-700 sm:col-span-2">{a.text}</span>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Facility status" id="facilities-h" right={<Link href="/ghg/emissions" className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary-900 px-4 text-base font-semibold text-white transition-colors hover:bg-primary-850 active:bg-primary-800">Enter monthly emissions</Link>}>
        <div className="overflow-x-auto rounded-lg bg-white">
          <table className="w-full min-w-xl text-left text-base">
            <caption className="sr-only">Facility status for the quarter</caption>
            <thead>
              <tr className="border-b border-gray-200 text-sm text-gray-700">
                <th scope="col" className="px-5 py-3 font-normal">Facility</th>
                <th scope="col" className="px-5 py-3 font-normal">Months entered</th>
                <th scope="col" className="px-5 py-3 font-normal">Status</th>
                <th scope="col" className="px-5 py-3 text-right font-normal">tonnes CO2e</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {d.facilities.map((f) => (
                <tr key={f.id}>
                  <td className="px-5 py-3 text-gray-900">{f.name} <span className="text-gray-600">({f.facility_type})</span></td>
                  <td className="px-5 py-3 tabular-nums text-gray-900">{f.months_entered} of 3</td>
                  <td className="px-5 py-3"><StatusPill status={f.status} /></td>
                  <td className="px-5 py-3 text-right tabular-nums text-gray-900">{fmt(f.total_tco2e, 0)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <Section title="How reliable are the numbers?" id="reliable-h">
        <Reliability companyId={companyId} year={year} quarter={quarter} />
      </Section>

      <Section title="Emissions over time" id="trend-h">
        <Trends companyId={companyId} year={year} quarter={quarter} />
      </Section>

      <p className="text-base text-gray-700">
        <Link href="/ghg/submission" className="font-semibold underline underline-offset-2">Open the filing</Link> to check, review and approve this quarter, or <Link href="/ghg/sources" className="font-semibold underline underline-offset-2">update the source inventory</Link>.
      </p>
    </div>
  );
}

const LEVELS: { label: string; tags: string[]; bar: string }[] = [
  { label: "Verified by a third party", tags: ["third_party_verified"], bar: "bg-primary-900" },
  { label: "Metered or surveyed", tags: ["metered", "field_surveyed"], bar: "bg-primary-700" },
  { label: "Estimated with a factor", tags: ["estimated", "factor_based"], bar: "bg-primary-300" },
];

/**
 * The client's three-level bar: what share of the emissions (in tonnes CO2e) rests on each kind of evidence. Satellite-corroborated
 * figures are not forced into a level, because the documents do not say which level they belong to. Figures with no tag are shown too.
 */
function Reliability({ companyId, year, quarter }: { companyId: string; year: number; quarter: number }) {
  const load = useCallback((t: string) => ghg.evidenceOverview(t, companyId, year, quarter), [companyId, year, quarter]);
  const [res, reload] = useResource(load);
  return (
    <Loaded resource={res} reload={reload}>
      {(o: EvidenceOverview) => {
        const at = (tags: string[]) => tags.reduce((a, t) => a + (o.tonnesByTag[t] ?? 0), 0);
        const total = Object.values(o.tonnesByTag).reduce((a, b) => a + b, 0);
        if (total <= 0) return <p className="text-base text-gray-700">No emissions are entered for this quarter yet.</p>;
        const rows = [
          ...LEVELS.map((l) => ({ label: l.label, t: at(l.tags), bar: l.bar })),
          { label: "Satellite-corroborated (level to be confirmed)", t: at(["satellite_corroborated"]), bar: "bg-primary-600" },
          { label: "No evidence tag", t: at(["none"]), bar: "bg-gray-400" },
        ];
        const pct = (t: number) => Math.round((t / total) * 100);
        return (
          <div className="rounded-lg bg-white p-5">
            <div className="flex h-4 w-full overflow-hidden rounded-full bg-gray-200" role="img" aria-label={rows.map((r) => `${r.label} ${pct(r.t)} percent`).join(", ")}>
              {rows.filter((r) => r.t > 0).map((r) => <div key={r.label} className={r.bar} style={{ width: `${(r.t / total) * 100}%` }} />)}
            </div>
            <ul className="mt-4 space-y-1 text-base text-gray-900">
              {rows.filter((r) => r.t > 0 || LEVELS.some((l) => l.label === r.label)).map((r) => (
                <li key={r.label} className="flex items-center gap-3"><span aria-hidden="true" className={`size-3 shrink-0 rounded-sm ${r.bar}`} />{r.label}: <span className="font-semibold tabular-nums">{pct(r.t)}%</span> <span className="text-gray-700">({fmt(r.t, 0)} tCO2e)</span></li>
              ))}
            </ul>
          </div>
        );
      }}
    </Loaded>
  );
}
