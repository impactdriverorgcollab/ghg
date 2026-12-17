"use client";

import Link from "next/link";
import { useState } from "react";
import { FilterSelect, Loaded, PageTitle, Pill, Table, Td, useLoad } from "./kit";
import { useUecs } from "./UecsContext";
import { formatDate, words, type Page, type Row } from "@/lib/uecs";

interface Item {
  kind: string;
  id: string;
  ref: string | null;
  title: string;
  date: string;
  status: string;
  path: string;
  assetLabel: string | null;
  responsibleLabel: string | null;
}

const KINDS = [
  { value: "obligation", label: "Obligations" },
  { value: "permit_expiry", label: "Permit expiry" },
  { value: "permit_renewal", label: "Permit renewal starts" },
  { value: "audit", label: "Audits and inspections" },
  { value: "corrective_action", label: "Corrective actions" },
  { value: "reply_due", label: "Replies due" },
  { value: "submission", label: "Submissions" },
];
const KIND_LABEL = Object.fromEntries(KINDS.map((k) => [k.value, k.label.replace(/s$/, "")]));

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Every deadline in one list, month by month. Late items are marked. */
export function Calendar() {
  const { api } = useUecs();
  const now = new Date();
  const [cursor, setCursor] = useState(() => new Date(now.getFullYear(), now.getMonth(), 1));
  const [kind, setKind] = useState("");
  const [asset, setAsset] = useState("");
  const from = iso(cursor);
  const to = iso(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0));
  const [res, reload] = useLoad(() => api.get<{ items: Item[]; today: string }>(`/calendar?from=${from}&to=${to}${kind ? `&kind=${kind}` : ""}${asset ? `&assetId=${asset}` : ""}`), [from, to, kind, asset]);
  const [assets] = useLoad(() => api.get<Page<Row>>("/r/assets?limit=200").catch(() => ({ rows: [], total: 0 }) as Page<Row>), []);
  const label = cursor.toLocaleDateString("en-GB", { month: "long", year: "numeric" });
  const move = (n: number) => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + n, 1));
  return (
    <div>
      <PageTitle title="Compliance calendar">Deadlines, permit renewals, audits, actions and replies owed, all in one place.</PageTitle>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => move(-1)} aria-label="Previous month" className="min-h-11 rounded-lg border border-gray-500 bg-white px-4 font-semibold text-gray-900 hover:bg-gray-100">Previous</button>
        <p className="min-w-40 text-center text-lg font-semibold text-gray-900" aria-live="polite">{label}</p>
        <button type="button" onClick={() => move(1)} aria-label="Next month" className="min-h-11 rounded-lg border border-gray-500 bg-white px-4 font-semibold text-gray-900 hover:bg-gray-100">Next</button>
        <button type="button" onClick={() => setCursor(new Date(now.getFullYear(), now.getMonth(), 1))} className="min-h-11 rounded-lg px-3 font-semibold text-gray-900 underline underline-offset-2">This month</button>
        <FilterSelect label="Type" value={kind} onChange={setKind} options={KINDS} />
        {assets.kind === "ok" && assets.data.rows.length > 0 && <FilterSelect label="Asset" value={asset} onChange={setAsset} options={assets.data.rows.map((a) => ({ value: a.id, label: String(a.name) }))} />}
      </div>
      <Loaded resource={res} reload={reload} empty={(d) => (d.items.length === 0 ? `Nothing is due in ${label}.` : null)}>
        {(d) => (
          <Table caption={`Deadlines in ${label}`} head={["Date", "What", "Type", "Asset", "Owner", "Status"]}>
            {d.items.map((i) => (
              <tr key={`${i.kind}-${i.id}-${i.date}`}>
                <Td className="whitespace-nowrap tabular-nums">{formatDate(i.date)}</Td>
                <Td strong>
                  <Link href={i.path} className="underline underline-offset-2">{i.title}</Link>
                  {i.ref && <span className="block text-sm font-normal text-gray-700">{i.ref}</span>}
                </Td>
                <Td>{KIND_LABEL[i.kind] ?? words(i.kind)}</Td>
                <Td>{i.assetLabel}</Td>
                <Td>{i.responsibleLabel}</Td>
                <Td><Pill status={i.status} /></Td>
              </tr>
            ))}
          </Table>
        )}
      </Loaded>
    </div>
  );
}
