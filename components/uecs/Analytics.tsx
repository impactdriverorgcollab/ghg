"use client";

import Link from "next/link";
import { useState } from "react";
import { Card, Empty, FilterSelect, Loaded, PageTitle, Table, Td, Tile, useLoad } from "./kit";
import { useUecs } from "./UecsContext";
import { words, type Page, type Row } from "@/lib/uecs";

interface Month { month: string }
interface Obl extends Month { due: number; onTime: number; late: number; failed: number; overdue: number; upcoming: number; onTimeRate: number | null }
interface Act extends Month { raised: number; closed: number }
interface Nc extends Month { raised: number }
interface Data {
  months: number;
  headline: { onTimeRate: number | null; dueSoFar: number; avgDaysToCloseAction: number | null; avgDaysNonComplianceOpen: number | null; openNonCompliances: number; overdueActions: number; reopenedActions: number };
  obligations: Obl[];
  actions: Act[];
  nonCompliances: { byMonth: Nc[]; byClass: { name: string; n: number }[]; repeats: { title: string; times: number; assets: number; latest: string }[]; busiestAssets: { id: string; name: string; nonCompliances: number; open: number }[] };
  permits: (Month & { expiring: number })[];
  reviews: { kind: string; decisions: number; avgHours: number | null }[];
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const label = (m: string) => `${MONTHS[Number(m.slice(5, 7)) - 1]} ${m.slice(2, 4)}`;
const num = (n: number | null, unit = "") => (n === null ? "Not enough yet" : `${n}${unit}`);

interface SeriesDef { key: string; name: string; fill: string }

// Written out in full so the styling tool can see every class it has to generate.
const SWATCH: Record<string, string> = {
  "fill-primary-700": "bg-primary-700",
  "fill-amber-600": "bg-amber-600",
  "fill-red-700": "bg-red-700",
  "fill-gray-700": "bg-gray-700",
  "fill-gray-300": "bg-gray-300",
  "fill-blue-700": "bg-blue-700",
};

/**
 * A column chart drawn as SVG. Every chart has the same figures as a table underneath (opened with "Show the figures"), so the numbers
 * never depend on colour or on reading a graphic. Wide charts scroll inside their own box on a narrow screen.
 */
function Columns({ title, rows, series, stacked = false }: { title: string; rows: (Month & Record<string, number | null | string>)[]; series: SeriesDef[]; stacked?: boolean }) {
  const [table, setTable] = useState(false);
  const W = Math.max(560, rows.length * 44 + 70);
  const H = 240;
  const pad = { l: 40, r: 10, t: 12, b: 34 };
  const totals = rows.map((r) => (stacked ? series.reduce((s, x) => s + Number(r[x.key] ?? 0), 0) : Math.max(...series.map((x) => Number(r[x.key] ?? 0)))));
  const top = Math.max(4, ...totals);
  const niceTop = top <= 4 ? 4 : Math.ceil(top / 4) * 4;
  const plotH = H - pad.t - pad.b;
  const slot = (W - pad.l - pad.r) / Math.max(rows.length, 1);
  const barW = Math.min(stacked ? 26 : 16, (slot - 6) / (stacked ? 1 : series.length));
  const y = (v: number) => pad.t + plotH - (v / niceTop) * plotH;
  const every = rows.length > 14 ? 2 : 1;
  const total = (k: string) => rows.reduce((s, r) => s + Number(r[k] ?? 0), 0);
  const summary = `${title}. ${series.map((s) => `${s.name}: ${total(s.key)}`).join(". ")}.`;
  return (
    <div>
      <ul className="mb-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-gray-900" aria-label="Key">
        {series.map((s) => (
          <li key={s.key} className="flex items-center gap-2">
            <span aria-hidden="true" className={`inline-block size-3 rounded-sm ${SWATCH[s.fill] ?? "bg-gray-500"}`} />
            {s.name}
          </li>
        ))}
      </ul>
      <div tabIndex={0} className="overflow-x-auto rounded-lg focus-visible:outline-2 focus-visible:outline-primary-700">
        <svg role="img" aria-label={summary} viewBox={`0 0 ${W} ${H}`} style={{ minWidth: W }} className="h-auto w-full text-gray-700">
          {[0, 1, 2, 3, 4].map((i) => {
            const v = (niceTop / 4) * i;
            return (
              <g key={i}>
                <line x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} className="stroke-gray-200" strokeWidth={1} />
                <text x={pad.l - 6} y={y(v) + 4} textAnchor="end" className="fill-gray-700 text-xs">
                  {v}
                </text>
              </g>
            );
          })}
          {rows.map((r, i) => {
            const x0 = pad.l + i * slot + slot / 2;
            let acc = 0;
            return (
              <g key={r.month}>
                {series.map((s, si) => {
                  const v = Number(r[s.key] ?? 0);
                  if (v === 0) return null;
                  const h = (v / niceTop) * plotH;
                  const x = stacked ? x0 - barW / 2 : x0 - (series.length * barW) / 2 + si * barW;
                  const yy = stacked ? y(acc + v) : y(v);
                  if (stacked) acc += v;
                  return (
                    <rect key={s.key} x={x} y={yy} width={barW - 1} height={h} className={s.fill}>
                      <title>{`${label(r.month)}: ${s.name} ${v}`}</title>
                    </rect>
                  );
                })}
                {i % every === 0 && (
                  <text x={x0} y={H - 12} textAnchor="middle" className="fill-gray-700 text-xs">
                    {label(r.month)}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
      <button type="button" onClick={() => setTable((v) => !v)} aria-expanded={table} className="mt-2 min-h-11 rounded-lg px-2 text-base font-semibold text-gray-900 underline underline-offset-2 hover:bg-gray-100">
        {table ? "Hide the figures" : "Show the figures"}
      </button>
      {table && (
        <Table caption={title} head={["Month", ...series.map((s) => s.name)]}>
          {rows.map((r) => (
            <tr key={r.month}>
              <Td strong>{label(r.month)}</Td>
              {series.map((s) => (
                <Td key={s.key} className="tabular-nums">{String(r[s.key] ?? 0)}</Td>
              ))}
            </tr>
          ))}
        </Table>
      )}
    </div>
  );
}

/** Trends over time, counted from the registers when the page opens. */
export function Analytics() {
  const { api } = useUecs();
  const [months, setMonths] = useState("12");
  const [asset, setAsset] = useState("");
  const [assets] = useLoad(() => api.get<Page<Row>>("/r/assets?limit=200").catch(() => ({ rows: [], total: 0 }) as Page<Row>), []);
  const [res, reload] = useLoad(() => api.get<Data>(`/analytics?months=${months}${asset ? `&assetId=${asset}` : ""}`), [months, asset]);
  return (
    <div>
      <PageTitle title="Trends">How the company is doing over time. Each figure says what it counts, and every chart has its figures in a table.</PageTitle>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <FilterSelect label="Period" value={months} onChange={(v) => setMonths(v || "12")} options={[{ value: "6", label: "6 months" }, { value: "12", label: "12 months" }, { value: "24", label: "24 months" }]} />
        {assets.kind === "ok" && assets.data.rows.length > 0 && <FilterSelect label="Asset" value={asset} onChange={setAsset} options={assets.data.rows.map((a) => ({ value: a.id, label: String(a.name) }))} />}
      </div>
      <Loaded resource={res} reload={reload}>
        {(d) => (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Tile label="Obligations done on time" value={num(d.headline.onTimeRate, "%")} note={d.headline.dueSoFar ? `Of ${d.headline.dueSoFar} that fell due in this period. On time means closed as compliant on or before the due date.` : "Nothing has fallen due in this period yet."} />
              <Tile label="Days to close an action" value={num(d.headline.avgDaysToCloseAction)} note={`On average, from raised to verified. ${d.headline.overdueActions} overdue now, ${d.headline.reopenedActions} reopened.`} />
              <Tile label="Days a non-compliance stays open" value={num(d.headline.avgDaysNonComplianceOpen)} note="On average, for those that are closed." />
              <Tile label="Open non-compliances" value={d.headline.openNonCompliances} />
            </div>

            <Card title="Obligations, by the month they were due">
              <Columns title="Obligations by month due" rows={d.obligations as never} stacked series={[{ key: "onTime", name: "Done on time", fill: "fill-primary-700" }, { key: "late", name: "Done late", fill: "fill-amber-600" }, { key: "failed", name: "Not compliant", fill: "fill-red-700" }, { key: "overdue", name: "Overdue and open", fill: "fill-gray-700" }, { key: "upcoming", name: "Not due yet", fill: "fill-gray-300" }]} />
            </Card>

            <Card title="Corrective actions raised and closed">
              <Columns title="Corrective actions by month" rows={d.actions as never} series={[{ key: "raised", name: "Raised", fill: "fill-amber-600" }, { key: "closed", name: "Closed (verified)", fill: "fill-primary-700" }]} />
            </Card>

            <Card title="Non-compliances found">
              <Columns title="Non-compliances by month identified" rows={d.nonCompliances.byMonth as never} series={[{ key: "raised", name: "Identified", fill: "fill-red-700" }]} />
              {d.nonCompliances.byClass.length > 0 && (
                <p className="mt-3 text-base text-gray-900">
                  By class: {d.nonCompliances.byClass.map((c) => `${c.n} ${c.name.toLowerCase()}`).join(", ")}.
                </p>
              )}
            </Card>

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <Card title="What keeps coming back" hint="The same problem raised more than once.">
                {d.nonCompliances.repeats.length === 0 ? (
                  <Empty>No problem has been raised twice.</Empty>
                ) : (
                  <Table caption="Repeated non-compliances" head={["Problem", "Times", "Assets", "Latest"]}>
                    {d.nonCompliances.repeats.map((r) => (
                      <tr key={r.title}>
                        <Td strong>{r.title}</Td>
                        <Td className="tabular-nums">{r.times}</Td>
                        <Td className="tabular-nums">{r.assets}</Td>
                        <Td>{r.latest}</Td>
                      </tr>
                    ))}
                  </Table>
                )}
              </Card>
              {d.nonCompliances.busiestAssets.length > 0 && (
                <Card title="Where they are raised" hint="Assets with the most non-compliances, all time.">
                  <Table caption="Assets by non-compliances" head={["Asset", "Total", "Still open"]}>
                    {d.nonCompliances.busiestAssets.map((a) => (
                      <tr key={a.id}>
                        <Td strong><Link href={`/uecs/assets/${a.id}`} className="underline underline-offset-2">{a.name}</Link></Td>
                        <Td className="tabular-nums">{a.nonCompliances}</Td>
                        <Td className="tabular-nums">{a.open}</Td>
                      </tr>
                    ))}
                  </Table>
                </Card>
              )}
            </div>

            <Card title="Permits expiring in the next 12 months">
              <Columns title="Permits expiring by month" rows={d.permits as never} series={[{ key: "expiring", name: "Expiring", fill: "fill-blue-700" }]} />
            </Card>

            <Card title="How long reviews take" hint="From being sent for review to a decision, over this period.">
              {d.reviews.length === 0 ? (
                <Empty>No reviews were decided in this period.</Empty>
              ) : (
                <Table caption="Review times" head={["Kind", "Decisions", "Average time"]}>
                  {d.reviews.map((r) => (
                    <tr key={r.kind}>
                      <Td strong>{r.kind === "obligation_review" ? "Obligations" : r.kind === "applicability_review" ? "Applicability decisions" : words(r.kind)}</Td>
                      <Td className="tabular-nums">{r.decisions}</Td>
                      <Td>{r.avgHours === null ? "" : r.avgHours >= 48 ? `${Math.round(r.avgHours / 24)} days` : `${r.avgHours} hours`}</Td>
                    </tr>
                  ))}
                </Table>
              )}
            </Card>
          </div>
        )}
      </Loaded>
    </div>
  );
}
