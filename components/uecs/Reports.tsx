"use client";

import Link from "next/link";
import { useState } from "react";
import { Button, TextField } from "@/components/ui/form";
import { NotificationChoices } from "./Account";
import { BackLink, Card, Empty, FileButton, FilterSelect, Loaded, Pager, PageTitle, Pill, Table, Td, Tile, useLoad } from "./kit";
import { useUecs } from "./UecsContext";
import { formatDate, formatDateTime, qs, words, type Page, type Row } from "@/lib/uecs";

interface Catalogue { key: string; title: string; description: string }
interface Run { title: string; description: string; organisation: string; generatedOn: string; columns: string[]; total: number; offset: number; rows: (string | number | null)[][] }
const SCREEN_PAGE = 100;

/** The ten reports, as a screen table with PDF and Excel downloads. */
export function Reports() {
  const { api } = useUecs();
  const [key, setKey] = useState("");
  const [asset, setAsset] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [cat, reloadCat] = useLoad(() => api.get<Catalogue[]>("/reports"), []);
  const [assets] = useLoad(() => api.get<Page<Row>>("/r/assets?limit=200").catch(() => ({ rows: [], total: 0 }) as Page<Row>), []);
  const filters = qs({ assetId: asset, from, to });
  return (
    <div>
      <PageTitle title="Reports">Choose a report, set the filters, then read it here or download it as a PDF or an Excel file.</PageTitle>
      <Loaded resource={cat} reload={reloadCat}>
        {(list) => (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {list.map((r) => (
                <button key={r.key} type="button" onClick={() => setKey(r.key)} aria-pressed={key === r.key} className={`min-h-11 rounded-lg p-4 text-left ${key === r.key ? "bg-primary-700 text-white" : "bg-white text-gray-900 hover:bg-gray-100"}`}>
                  <span className="block text-base font-semibold">{r.title}</span>
                  <span className={`mt-1 block text-sm ${key === r.key ? "text-primary-50" : "text-gray-700"}`}>{r.description}</span>
                </button>
              ))}
            </div>
            {key && (
              <Card title={list.find((r) => r.key === key)?.title}>
                <div className="mb-4 flex flex-wrap items-end gap-3">
                  {assets.kind === "ok" && assets.data.rows.length > 0 && <FilterSelect label="Asset" value={asset} onChange={setAsset} options={assets.data.rows.map((a) => ({ value: a.id, label: String(a.name) }))} />}
                  <div className="w-44"><TextField label="From" name="from" type="date" optional value={from} onChange={(e) => setFrom(e.target.value)} /></div>
                  <div className="w-44"><TextField label="To" name="to" type="date" optional value={to} onChange={(e) => setTo(e.target.value)} /></div>
                  <div className="w-44"><FileButton path={`/reports/${key}/file/pdf${filters}`} label="Download PDF" variant="primary" /></div>
                  <div className="w-44"><FileButton path={`/reports/${key}/file/xlsx${filters}`} label="Download Excel" /></div>
                </div>
                <ReportView reportKey={key} filters={filters} />
              </Card>
            )}
          </div>
        )}
      </Loaded>
    </div>
  );
}

function ReportView({ reportKey, filters }: { reportKey: string; filters: string }) {
  const { api } = useUecs();
  const [offset, setOffset] = useState(0);
  const [res, reload] = useLoad(() => api.get<Run>(`/reports/${reportKey}${filters}${filters ? "&" : "?"}offset=${offset}`), [reportKey, filters, offset]);
  return (
    <Loaded resource={res} reload={reload} empty={(d) => (d.rows.length === 0 ? "Nothing matches these filters." : null)}>
      {(d) => (
        <div>
          <p className="mb-2 text-sm text-gray-700">Produced on {formatDate(d.generatedOn)}. {d.total} row{d.total === 1 ? "" : "s"}.</p>
          <Table caption={d.title} head={d.columns}>
            {d.rows.map((r, i) => (
              <tr key={i}>{r.map((c, j) => <Td key={j} strong={j === 0}>{c === null ? "" : String(c)}</Td>)}</tr>
            ))}
          </Table>
          <Pager total={d.total} limit={SCREEN_PAGE} offset={d.offset} onChange={setOffset} />
          {d.total > SCREEN_PAGE && <p className="mt-2 text-sm text-gray-700">The downloads hold all {d.total} rows.</p>}
        </div>
      )}
    </Loaded>
  );
}

interface Perm { id: string; ref: string; title: string; status: string; expiryDate: string | null; daysToExpiry: number | null }
interface AssetView {
  asset: { id: string; name: string; status: string; licenceNumber: string | null };
  obligations: { total: number; overdue: number; dueThisWeek: number; dueThisMonth: number; complianceRate: number | null };
  permits: { active: number; expired: number; renewalDue: number };
  permitList: Perm[];
  nonCompliances: { open: number };
  bySeverity: { name: string; n: number }[];
  correctiveActions: { overdue: number; open: number };
  upcoming: { id: string; ref: string; title: string; dueDate: string; status: string }[];
  audits: { id: string; ref: string; title: string; status: string; scheduledDate: string | null }[];
}

/** One field or location: its obligations, permits, audits and open problems. */
export function AssetDashboard({ id }: { id: string }) {
  const { api } = useUecs();
  const [res, reload] = useLoad(() => api.get<AssetView>(`/dashboards/assets/${id}`), [id]);
  return (
    <div>
      <BackLink href="/uecs">Dashboard</BackLink>
      <Loaded resource={res} reload={reload}>
        {(d) => (
          <div className="space-y-5">
            <PageTitle title={d.asset.name} eyebrow={d.asset.licenceNumber ? `Licence ${d.asset.licenceNumber}` : "Asset"} action={<Pill status={d.asset.status} />} />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Tile label="Compliance rate" value={d.obligations.complianceRate === null ? "No closed work yet" : `${d.obligations.complianceRate}%`} />
              <Tile label="Overdue obligations" value={d.obligations.overdue} note={`${d.obligations.dueThisMonth} due in the next 30 days`} />
              <Tile label="Open non-compliances" value={d.nonCompliances.open} note={d.bySeverity.map((s) => `${s.n} ${s.name.toLowerCase()}`).join(", ") || undefined} />
              <Tile label="Overdue actions" value={d.correctiveActions.overdue} note={`${d.correctiveActions.open} open`} />
            </div>
            <Card title="Permits">
              {d.permitList.length === 0 ? <Empty>No permits for this asset.</Empty> : (
                <Table caption="Permits" head={["Ref", "Permit", "Status", "Expires", "Days left"]}>
                  {d.permitList.map((p) => (
                    <tr key={p.id}>
                      <Td>{p.ref}</Td>
                      <Td strong><Link href={`/uecs/permits/${p.id}`} className="underline underline-offset-2">{p.title}</Link></Td>
                      <Td><Pill status={p.status} /></Td>
                      <Td>{formatDate(p.expiryDate)}</Td>
                      <Td className="tabular-nums">{p.daysToExpiry === null ? "" : p.daysToExpiry < 0 ? "Expired" : p.daysToExpiry}</Td>
                    </tr>
                  ))}
                </Table>
              )}
            </Card>
            <Card title="Next deadlines">
              {d.upcoming.length === 0 ? <Empty>No open deadlines.</Empty> : (
                <Table caption="Deadlines" head={["Ref", "Obligation", "Due", "Status"]}>
                  {d.upcoming.map((u) => (
                    <tr key={u.id}>
                      <Td>{u.ref}</Td>
                      <Td strong><Link href={`/uecs/obligations/${u.id}`} className="underline underline-offset-2">{u.title}</Link></Td>
                      <Td>{formatDate(u.dueDate)}</Td>
                      <Td><Pill status={u.status} /></Td>
                    </tr>
                  ))}
                </Table>
              )}
            </Card>
            <Card title="Audits and inspections">
              {d.audits.length === 0 ? <Empty>None recorded for this asset.</Empty> : (
                <Table caption="Audits" head={["Ref", "Audit or inspection", "Date", "Status"]}>
                  {d.audits.map((a) => (
                    <tr key={a.id}>
                      <Td>{a.ref}</Td>
                      <Td strong><Link href={`/uecs/audits/${a.id}`} className="underline underline-offset-2">{a.title}</Link></Td>
                      <Td>{formatDate(a.scheduledDate)}</Td>
                      <Td><Pill status={a.status} /></Td>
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

const PAGE = 50;
interface AuditRow { id: string; at: string; action: string; entityType: string; entityId: string | null; actor: string; detail: Record<string, unknown> }

/** The record of who did what and when. It cannot be edited or removed. */
export function History() {
  const { api } = useUecs();
  const [offset, setOffset] = useState(0);
  const [res, reload] = useLoad(() => api.get<{ rows: AuditRow[]; total: number }>(`/history?limit=${PAGE}&offset=${offset}`), [offset]);
  return (
    <div>
      <PageTitle title="History">Every change in your organisation, newest first. This record cannot be changed or deleted.</PageTitle>
      <Loaded resource={res} reload={reload} empty={(d) => (d.total === 0 ? "Nothing has happened yet." : null)}>
        {({ rows, total }) => (
          <>
          <Table caption="History" head={["When", "Who", "What happened", "Record"]}>
            {rows.map((r) => (
              <tr key={r.id}>
                <Td className="whitespace-nowrap">{formatDateTime(r.at)}</Td>
                <Td>{r.actor}</Td>
                <Td strong>{words(r.action)}</Td>
                <Td>{words(r.entityType)}</Td>
              </tr>
            ))}
          </Table>
          <Pager total={total} limit={PAGE} offset={offset} onChange={setOffset} />
          </>
        )}
      </Loaded>
    </div>
  );
}

const NOTE_PAGE = 30;
interface Note { id: string; kind: string; title: string; body: string; path: string | null; createdAt: string; read: boolean; orgName: string | null }

export function Notifications() {
  const { api } = useUecs();
  const [offset, setOffset] = useState(0);
  const [res, reload] = useLoad(() => api.root.get<{ items: Note[]; unread: number; total: number }>(`/notifications?limit=${NOTE_PAGE}&offset=${offset}`), [offset]);
  const [busy, setBusy] = useState(false);
  async function markAll() {
    setBusy(true);
    try {
      await api.root.post("/notifications/read", { all: true });
      window.dispatchEvent(new Event("uecs-notifications-changed"));
      reload();
    } finally {
      setBusy(false);
    }
  }
  async function open(n: Note) {
    if (!n.read) {
      await api.root.post("/notifications/read", { ids: [n.id] }).catch(() => undefined);
      window.dispatchEvent(new Event("uecs-notifications-changed"));
    }
  }
  return (
    <div>
      <PageTitle title="Notifications" action={<div className="w-full sm:w-48"><Button variant="secondary" onClick={markAll} loading={busy} loadingLabel="Saving">Mark all as read</Button></div>}>
        Deadlines, reviews waiting for you, and changes to things you own.
      </PageTitle>
      <Loaded resource={res} reload={reload} empty={(d) => (d.total === 0 ? "No notifications." : null)}>
        {(d) => (
          <>
          <ul className="divide-y divide-gray-200 overflow-hidden rounded-lg bg-white">
            {d.items.map((n) => (
              <li key={n.id} className="p-4">
                {n.path ? (
                  <Link href={n.path} onClick={() => open(n)} className="block">
                    <NoteBody n={n} />
                  </Link>
                ) : (
                  <NoteBody n={n} />
                )}
              </li>
            ))}
          </ul>
          <Pager total={d.total} limit={NOTE_PAGE} offset={offset} onChange={setOffset} />
          </>
        )}
      </Loaded>
      <NotificationChoices />
    </div>
  );
}

function NoteBody({ n }: { n: Note }) {
  return (
    <>
      <p className={`text-base text-gray-900 ${n.read ? "" : "font-semibold"}`}>{n.read ? "" : "New. "}{n.title}</p>
      {n.body && <p className="text-base text-gray-800">{n.body}</p>}
      <p className="mt-1 text-sm text-gray-700">{formatDateTime(n.createdAt)}{n.orgName ? `, ${n.orgName}` : ""}</p>
    </>
  );
}
