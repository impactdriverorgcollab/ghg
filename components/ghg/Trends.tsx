"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { Loaded, useResource } from "@/components/dashboard/resource";
import { fmt, ghg, type Grain, type TrendPoint } from "@/lib/ghg";

const VIEWS: { grain: Grain; label: string; heading: string; rows: number }[] = [
  { grain: "month", label: "Months", heading: "the last twelve months", rows: 6 },
  { grain: "quarter", label: "Quarters", heading: "the last eight quarters", rows: 4 },
  { grain: "year", label: "Years", heading: "the last five years", rows: 5 },
];

/** Total emissions by month, quarter or year, and intensity where production is on file. A gap is shown as a gap. */
export function Trends({ companyId, year, quarter }: { companyId: string; year: number; quarter: number }) {
  const [grain, setGrain] = useState<Grain>("quarter");
  const load = useCallback((t: string) => ghg.series(t, companyId, grain, year, quarter).then((points) => ({ points, grain })), [companyId, grain, year, quarter]);
  const [res, reload] = useResource(load);
  const view = VIEWS.find((v) => v.grain === grain)!;
  return (
    <div>
      <div role="radiogroup" aria-label="Compare by" className="mb-3 flex flex-wrap gap-2">
        {VIEWS.map((v) => (
          <button
            key={v.grain}
            type="button"
            role="radio"
            aria-checked={v.grain === grain}
            onClick={() => setGrain(v.grain)}
            className={`min-h-11 rounded-full border px-4 text-base transition-colors sm:text-sm ${v.grain === grain ? "border-ghg-700 bg-ghg-50 font-semibold text-ghg-800" : "border-gray-500 bg-white text-gray-900 hover:bg-gray-100 active:bg-gray-200"}`}
          >
            {v.label}
          </button>
        ))}
      </div>
      <Loaded resource={res} reload={reload}>
        {(d) => <Chart points={d.points} grain={d.grain} heading={view.heading} tableRows={view.rows} />}
      </Loaded>
    </div>
  );
}

function Chart({ points, grain, heading, tableRows }: { points: TrendPoint[]; grain: Grain; heading: string; tableRows: number }) {
  const max = Math.max(1, ...points.map((p) => p.total));
  const W = 640;
  const H = 180;
  const gap = grain === "month" ? 6 : 10;
  const bw = (W - gap * (points.length - 1)) / points.length;
  const any = points.some((p) => p.rows > 0);
  const latest = points[points.length - 1];
  const crowded = points.length > 8;
  const shortLabel = (p: TrendPoint) => (grain === "month" ? p.label.split(" ")[0] : p.label);

  return (
    <div className="rounded-lg bg-white p-4 sm:p-5">
      <p className="mb-3 text-sm text-gray-700">Total tonnes CO2e for {heading}. A period with no entries shows no bar.</p>
      {!any ? (
        <p className="text-base text-gray-700 sm:text-sm">Nothing entered in {heading}.</p>
      ) : (
        <>
          <svg viewBox={`0 0 ${W} ${H + 36}`} role="img" aria-label={`Total emissions for ${heading}. ${points.map((p) => `${p.label}: ${p.rows ? fmt(p.total, 0) : "no data"}`).join(". ")}.`} className="h-auto w-full">
            <line x1="0" x2={W} y1={H} y2={H} className="stroke-gray-300" />
            {points.map((p, i) => {
              const h = p.rows ? Math.max(2, (p.total / max) * (H - 24)) : 0;
              const x = i * (bw + gap);
              return (
                <g key={p.label}>
                  {p.rows > 0 && <rect x={x} y={H - h} width={bw} height={h} rx="3" className={p.incompleteRows ? "fill-gray-500" : "fill-ghg-700"} />}
                  {p.rows > 0 && !crowded && <text x={x + bw / 2} y={H - h - 6} textAnchor="middle" className="fill-gray-900 text-xs">{fmt(p.total, 0)}</text>}
                  <text x={x + bw / 2} y={H + 18} textAnchor="middle" className="fill-gray-700 text-xs">{shortLabel(p)}</text>
                </g>
              );
            })}
          </svg>
          {points.some((p) => p.incompleteRows > 0) && <p className="mb-2 text-sm text-gray-700">Grey bars include rows with a gas not entered, so their totals are understated.</p>}
        </>
      )}

      <h3 className="mt-4 text-base font-semibold text-gray-900">Gases and intensity</h3>
      <p className="mb-2 text-sm text-gray-700">Intensity is kilograms CO2e per barrel of oil equivalent. It needs production for every month that has emissions, so it is left blank when production is missing.</p>
      <div tabIndex={0} className="overflow-x-auto focus-visible:outline-2 focus-visible:outline-primary-700">
        <table className="w-full min-w-lg text-left text-base sm:text-sm">
          <caption className="sr-only">Gases and intensity for each period</caption>
          <thead>
            <tr className="border-b border-gray-200 text-sm text-gray-700">
              <th scope="col" className="py-2 pr-4 font-normal">Period</th>
              <th scope="col" className="py-2 pr-4 text-right font-normal">CO2</th>
              <th scope="col" className="py-2 pr-4 text-right font-normal">CH4</th>
              <th scope="col" className="py-2 pr-4 text-right font-normal">N2O</th>
              <th scope="col" className="py-2 pr-4 text-right font-normal">kg CO2e per boe</th>
              <th scope="col" className="py-2 text-right font-normal">kg CH4 per boe</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {[...points].reverse().filter((p) => p.rows > 0).slice(0, tableRows).map((p) => (
              <tr key={p.label}>
                <td className="py-2 pr-4 text-gray-900">{p.label}</td>
                <td className="py-2 pr-4 text-right tabular-nums text-gray-900">{fmt(p.co2, 0)}</td>
                <td className="py-2 pr-4 text-right tabular-nums text-gray-900">{fmt(p.ch4, 0)}</td>
                <td className="py-2 pr-4 text-right tabular-nums text-gray-900">{fmt(p.n2o, 0)}</td>
                <td className="py-2 pr-4 text-right tabular-nums text-gray-900">{p.intensity === null ? "Not available" : fmt(p.intensity, 1)}</td>
                <td className="py-2 text-right tabular-nums text-gray-900">{p.ch4Intensity === null ? "Not available" : fmt(p.ch4Intensity, 1)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {latest.intensity === null && latest.intensityNote && (
        <p className="mt-3 text-base text-gray-700 sm:text-sm">{latest.label}: {latest.intensityNote} <Link href="/ghg/production" className="font-semibold underline underline-offset-2">Enter production</Link>.</p>
      )}
    </div>
  );
}
