"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { SelectField } from "@/components/ui/form";
import { fmt, ghg, GHG_PLATFORM_NAME, type Breakdown, type DashboardCards, type EmissionRow, type EvidenceOverview, type QuarterSummary } from "@/lib/ghg";
import { getToken } from "@/lib/session";
import { CompanyGate } from "./CompanyGate";
import { useGhg } from "./GhgContext";
import { Trends } from "./Trends";
import { MyActions } from "./MyActions";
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
      <MyActions />

      <div className="mb-6 grid max-w-xl grid-cols-5 gap-3">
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
  const { company } = useGhg();
  const basic = company?.plan === "explore";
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
    <div className="space-y-8">
      <Section title="Quarter overview" id="overview-h">
        <Cards companyId={companyId} year={year} quarter={quarter} total={d.totalTco2e} complete={`${complete} of ${d.facilities.length} facilities complete`} rows={rows} />
      </Section>

      <Section title="Needs attention" id="attention-h">
        {attention.length === 0 ? (
          <p className="rounded-lg bg-white p-4 text-base text-gray-700 sm:text-sm">No open issues for this quarter.</p>
        ) : (
          <ul className="divide-y divide-gray-200 overflow-hidden rounded-lg bg-white">
            {attention.map((a) => (
              <li key={a.title} className="grid grid-cols-1 items-center gap-x-4 gap-y-1 px-4 py-3 sm:grid-cols-3">
                <span className="text-base font-semibold text-gray-900 sm:text-sm">{a.title}</span>
                <span className="text-base text-gray-700 sm:col-span-2 sm:text-sm">{a.text}</span>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Facility status" id="facilities-h" right={<Link href="/ghg/emissions" className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary-900 px-4 text-sm font-semibold text-white transition-colors hover:bg-primary-850 active:bg-primary-800">Enter monthly emissions</Link>}>
        <div tabIndex={0} className="overflow-x-auto rounded-lg bg-white focus-visible:outline-2 focus-visible:outline-primary-700">
          <table className="w-full min-w-xl text-left text-base sm:text-sm">
            <caption className="sr-only">Facility status for the quarter</caption>
            <thead>
              <tr className="border-b border-gray-200 text-sm text-gray-700">
                <th scope="col" className="px-4 py-2.5 font-normal">Facility</th>
                <th scope="col" className="px-4 py-2.5 font-normal">Months entered</th>
                <th scope="col" className="px-4 py-2.5 font-normal">Status</th>
                <th scope="col" className="px-4 py-2.5 text-right font-normal">tonnes CO2e</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {d.facilities.map((f) => (
                <tr key={f.id}>
                  <td className="px-4 py-2.5 text-gray-900">{f.name} <span className="text-gray-600">({f.facility_type})</span></td>
                  <td className="px-4 py-2.5 tabular-nums text-gray-900">{f.months_entered} of 3</td>
                  <td className="px-4 py-2.5"><StatusPill status={f.status} /></td>
                  <td className="px-4 py-2.5 text-right tabular-nums text-gray-900">{fmt(f.total_tco2e, 0)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      {basic ? (
        <p className="rounded-lg bg-white p-4 text-base text-gray-700 sm:text-sm">You are on the Explore plan, which has the basic completeness dashboard. Emissions by source, data reliability and trends are part of the Operator plan.</p>
      ) : (
        <>
          <Section title="Emissions by source (tonnes CO2e)" id="source-h">
            <BySource companyId={companyId} year={year} quarter={quarter} facilityIds={d.facilities.map((f) => f.id)} />
          </Section>

          <Section title="Data reliability" id="reliable-h">
            <Reliability companyId={companyId} year={year} quarter={quarter} />
          </Section>

          <Section title="Emissions over time" id="trend-h">
            <Trends companyId={companyId} year={year} quarter={quarter} />
          </Section>
        </>
      )}

      <p className="text-base text-gray-700 sm:text-sm">
        <Link href="/ghg/submission" className="font-semibold underline underline-offset-2">Open the filing</Link> to check, review and approve this quarter, or <Link href="/ghg/sources" className="font-semibold underline underline-offset-2">update the source inventory</Link>.
      </p>
    </div>
  );
}

const LEVELS: { label: string; tags: string[]; bar: string }[] = [
  { label: "Verified by a third party", tags: ["third_party_verified"], bar: "bg-primary-900" },
  { label: "Metered or surveyed", tags: ["metered", "field_surveyed", "satellite_corroborated"], bar: "bg-primary-700" },
  { label: "Estimated with a factor", tags: ["estimated", "factor_based"], bar: "bg-primary-300" },
];

/**
 * The client's three-level bar: what share of the emissions (in tonnes CO2e) rests on each kind of evidence. A satellite-corroborated
 * figure counts with "Metered or surveyed", because a satellite detection is a measurement, not an estimate. OGMP 2.0 says satellites
 * alone are not site-level measurement for level 5, so the legend says it is included. Figures with no tag are shown too.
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
          { label: "No evidence tag", t: at(["none"]), bar: "bg-gray-400" },
        ];
        const pct = (t: number) => Math.round((t / total) * 100);
        return (
          <div className="rounded-lg bg-white p-4 sm:p-5">
            <div className="flex h-3 w-full overflow-hidden rounded-full bg-gray-200" role="img" aria-label={rows.map((r) => `${r.label} ${pct(r.t)} percent`).join(", ")}>
              {rows.filter((r) => r.t > 0).map((r) => <div key={r.label} className={r.bar} style={{ width: `${(r.t / total) * 100}%` }} />)}
            </div>
            <ul className="mt-4 space-y-1 text-base text-gray-900 sm:text-sm">
              {rows.filter((r) => r.t > 0 || LEVELS.some((l) => l.label === r.label)).map((r) => (
                <li key={r.label} className="flex items-center gap-3"><span aria-hidden="true" className={`size-3 shrink-0 rounded-sm ${r.bar}`} />{r.label}: <span className="font-semibold tabular-nums">{pct(r.t)}%</span> <span className="text-gray-700">({fmt(r.t, 0)} tCO2e)</span></li>
              ))}
            </ul>
            <p className="mt-3 text-sm text-gray-700">Metered or surveyed includes figures corroborated by satellite detection. Satellite data supports a figure and flags leaks to investigate. It does not replace a site measurement.</p>
          </div>
        );
      }}
    </Loaded>
  );
}

const TIER_NOTE = "From January 2027 NUPRC requires Tier 3, or OGMP level 4 or 5.";
const PLAN_NOTE = { added: "Tier 3 plan: added", missing: "Tier 3 plan: not yet added", not_needed: "Tier 3 plan: not needed this quarter", unknown: "Tier 3 plan: not checked" } as const;
const whenText = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

/** The four cards at the top of the client's dashboard: data complete, total emissions, methodology, next submission. */
function Cards({ companyId, year, quarter, total, complete, rows }: { companyId: string; year: number; quarter: number; total: number; complete: string; rows: number }) {
  const load = useCallback((t: string) => ghg.dashboardCards(t, companyId, year, quarter), [companyId, year, quarter]);
  const [res, reload] = useResource(load);
  return (
    <Loaded resource={res} reload={reload}>
      {(c: DashboardCards) => {
        const m = c.methodology;
        const tier = m.lowestTier === null ? "Not entered" : `Tier ${m.lowestTier}`;
        return (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Tile label="Data complete" value={c.dataComplete.pct === null ? "No rows yet" : `${c.dataComplete.pct}%`} note={c.dataComplete.total > 0 ? `of the required fields in the ${rows} ${rows === 1 ? "row" : "rows"} entered. ${complete}.` : complete} />
            <Tile label="Total emissions" value={fmt(total, 0)} note="tonnes CO2e this quarter" />
            <Tile label="Methodology" value={tier} note={`Lowest tier in use. ${PLAN_NOTE[m.tier3Plan]}. ${TIER_NOTE}`} />
            <Tile label="Next submission" value={c.nextSubmission ? whenText(c.nextSubmission) : "Not set"} note={c.nextSubmission ? (c.nextSubmissionInfo ? `${c.nextSubmissionInfo.daysLeft < 0 ? "The date has passed." : c.nextSubmissionInfo.daysLeft === 0 ? "Due today." : `${c.nextSubmissionInfo.daysLeft} ${c.nextSubmissionInfo.daysLeft === 1 ? "day" : "days"} left.`} Q${c.nextSubmissionInfo.quarter} ${c.nextSubmissionInfo.year} is ${c.nextSubmissionInfo.approved ? "approved" : "not approved yet"}.` : "Date confirmed by the administrator") : "Confirm the date with NUPRC. The administrator sets it."} />
          </div>
        );
      }}
    </Loaded>
  );
}

/** Bars by emission source. Click a bar to see the monthly records, with their evidence tags, behind it. */
function BySource({ companyId, year, quarter, facilityIds }: { companyId: string; year: number; quarter: number; facilityIds: string[] }) {
  const load = useCallback((t: string) => ghg.breakdown(t, companyId, year, quarter), [companyId, year, quarter]);
  const [res, reload] = useResource(load);
  const [open, setOpen] = useState<string | null>(null);
  const [rows, setRows] = useState<EmissionRow[] | null>(null);
  const [error, setError] = useState("");

  async function show(name: string) {
    if (open === name) {
      setOpen(null);
      return;
    }
    const token = getToken();
    if (!token) return;
    setOpen(name);
    setRows(null);
    setError("");
    try {
      const all = await ghg.records(token, { year, quarter });
      setRows(all.filter((r) => r.emission_source === name && facilityIds.includes(r.facility_id)));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
    }
  }

  return (
    <Loaded resource={res} reload={reload} empty={(b: Breakdown) => (b.bySource.length === 0 ? "No emissions are entered for this quarter yet." : null)}>
      {(b: Breakdown) => {
        const max = Math.max(...b.bySource.map((x) => x.total), 1);
        return (
          <div className="rounded-lg bg-white p-4 sm:p-5">
            <ul className="space-y-2">
              {b.bySource.map((x) => (
                <li key={x.name}>
                  <button type="button" onClick={() => void show(x.name)} aria-expanded={open === x.name} className="-mx-2 block min-h-11 w-full rounded-lg px-2 py-1 text-left transition-colors hover:bg-gray-50 active:bg-gray-100">
                    <span className="flex items-baseline justify-between gap-3 text-base text-gray-900 sm:text-sm"><span>{x.name}</span><span className="font-semibold tabular-nums">{fmt(x.total, 0)}</span></span>
                    <span className="mt-1.5 block h-2 w-full overflow-hidden rounded-full bg-gray-200"><span className="block h-full rounded-full bg-primary-700" style={{ width: `${Math.max((x.total / max) * 100, x.total > 0 ? 2 : 0)}%` }} /></span>
                  </button>
                  {open === x.name && (
                    <div className="mt-2 rounded-lg bg-canvas px-4 py-3 text-base sm:text-sm">
                      {error && <p className="text-red-900">{error}</p>}
                      {!error && rows === null && <p className="text-gray-700">Loading records…</p>}
                      {rows && rows.length === 0 && <p className="text-gray-700">No records.</p>}
                      {rows && rows.length > 0 && (
                        <ul className="divide-y divide-gray-200">
                          {rows.map((r) => (
                            <li key={r.id} className="py-2 text-gray-900">{r.facility_name}, {r.year}-{String(r.month).padStart(2, "0")}: {r.total === null ? "total not worked out" : `${fmt(r.total, 0)} tCO2e`}. {r.framework_adopted ?? "No method"}. Evidence: {r.evidence_tag ? r.evidence_tag.replace(/_/g, " ") : "none"}.</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </li>
              ))}
            </ul>
            <p className="mt-3 text-sm text-gray-700">Select a source to see its monthly records and evidence.</p>
          </div>
        );
      }}
    </Loaded>
  );
}
