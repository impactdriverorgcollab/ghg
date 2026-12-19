"use client";

import Link from "next/link";
import { useState } from "react";
import { OnboardingCard } from "./Onboarding";
import { Card, Empty, Loaded, Notice, PageTitle, Pill, Section, Table, Td, Tile, useLoad } from "./kit";
import { useUecs } from "./UecsContext";
import { formatDate, type Page } from "@/lib/uecs";

interface Upcoming {
  id: string;
  ref: string;
  title: string;
  dueDate: string;
  assetLabel: string | null;
  responsibleLabel: string | null;
  status: string;
}
interface Management {
  today: string;
  obligations: { total: number; overdue: number; dueThisWeek: number; dueThisMonth: number; complianceRate: number | null; complianceBasis: { compliant: number; notCompliant: number }; byStatus: Record<string, number> };
  permits: { active: number; expired: number; renewalDue: number; renewing: number };
  nonCompliances: { open: number; closed: number };
  bySeverity: { name: string; n: number }[];
  correctiveActions: { overdue: number; open: number; awaitingVerification: number };
  library: { approvedRequirements: number; assessed: number; needReassessment: number; unassessed: number };
  perAsset: { id: string; name: string; open: number; overdue: number; good: number; bad: number; rate: number | null }[];
  upcoming: Upcoming[];
}
interface ManagerView {
  waiting: Record<string, number>;
  mine: { id: string; ref: string; title: string; dueDate: string | null; status: string }[];
  late: { id: string; ref: string; title: string; dueDate: string; responsibleLabel: string | null; daysLate: number }[];
  expiring: { id: string; ref: string; title: string; expiryDate: string; daysToExpiry: number }[];
}

const rate = (r: number | null) => (r === null ? "No closed work yet" : `${r}%`);

/** What each person sees first. Managers get their review queue, executives get the whole picture, everyone else gets their own work. */
export function Dashboard() {
  const { can, org } = useUecs();
  const [view, setView] = useState<"management" | "manager">(can("dashboard.view") && !can("obligations.review") ? "management" : can("obligations.review", "obligations.manage") ? "manager" : "management");
  const dashboards = can("dashboard.view");
  if (!dashboards)
    return (
      <>
        <OnboardingCard />
        <MyWork />
      </>
    );
  const manager = can("obligations.review", "obligations.manage");
  return (
    <div>
      <PageTitle title={org?.name ?? "Dashboard"} eyebrow="Compliance at a glance">
        Every number here is counted from the registers when you open the page.
      </PageTitle>
      <OnboardingCard />
      {manager && (
        <div role="tablist" aria-label="Dashboard view" className="mb-5 flex gap-2">
          {(["manager", "management"] as const).map((v) => (
            <button key={v} role="tab" aria-selected={view === v} onClick={() => setView(v)} className={`min-h-11 rounded-lg px-4 text-base font-semibold ${view === v ? "bg-primary-700 text-white" : "border border-gray-500 bg-white text-gray-900 hover:bg-gray-100"}`}>
              {v === "manager" ? "My queue" : "Whole organisation"}
            </button>
          ))}
        </div>
      )}
      {view === "manager" && manager ? <ManagerQueue /> : <WholeOrg />}
    </div>
  );
}

function WholeOrg() {
  const { api } = useUecs();
  const [res, reload] = useLoad(() => api.get<Management>("/dashboards/management"), []);
  return (
    <Loaded resource={res} reload={reload}>
      {(d) => (
        <div className="space-y-6">
          {d.library.unassessed > 0 && d.library.approvedRequirements > 0 && (
            <Notice>
              {d.library.unassessed} of {d.library.approvedRequirements} requirements in the library have not been assessed yet. <Link href="/uecs/library?coverage=unassessed" className="font-semibold underline underline-offset-2">Review them</Link>.
            </Notice>
          )}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Tile label="Compliance rate" value={rate(d.obligations.complianceRate)} note={`${d.obligations.complianceBasis.compliant} compliant, ${d.obligations.complianceBasis.notCompliant} not compliant or late. Work not yet due is left out.`} />
            <Tile label="Overdue obligations" value={d.obligations.overdue} note={`${d.obligations.dueThisWeek} due this week, ${d.obligations.dueThisMonth} in the next 30 days`} />
            <Tile label="Open non-compliances" value={d.nonCompliances.open} note={d.bySeverity.map((s) => `${s.n} ${s.name.toLowerCase()}`).join(", ") || "None open"} />
            <Tile label="Overdue corrective actions" value={d.correctiveActions.overdue} note={`${d.correctiveActions.open} open, ${d.correctiveActions.awaitingVerification} waiting for verification`} />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Tile label="Active permits" value={d.permits.active} note={`${d.permits.renewalDue} to renew soon, ${d.permits.expired} expired`} />
            <Tile label="Obligations in total" value={d.obligations.total} />
            <Tile label="Requirements assessed" value={`${d.library.assessed} of ${d.library.approvedRequirements}`} note={d.library.needReassessment ? `${d.library.needReassessment} need another look after a change` : undefined} />
            <Tile label="Permits being renewed" value={d.permits.renewing} />
          </div>
          <Section title="By asset" id="by-asset">
            {d.perAsset.length === 0 ? (
              <Empty>No assets yet. Add them under Organisation, then link obligations to them.</Empty>
            ) : (
              <Table caption="Compliance by asset" head={["Asset", "Open", "Overdue", "Compliance rate"]}>
                {d.perAsset.map((a) => (
                  <tr key={a.id}>
                    <Td strong>
                      <Link href={`/uecs/assets/${a.id}`} className="underline underline-offset-2">
                        {a.name}
                      </Link>
                    </Td>
                    <Td className="tabular-nums">{a.open}</Td>
                    <Td className="tabular-nums">{a.overdue}</Td>
                    <Td>{rate(a.rate)}</Td>
                  </tr>
                ))}
              </Table>
            )}
          </Section>
          <Section title="Next deadlines" id="next" right={<Link href="/uecs/calendar" className="min-h-11 content-center text-base font-semibold underline underline-offset-2">Open the calendar</Link>}>
            <UpcomingTable rows={d.upcoming} />
          </Section>
        </div>
      )}
    </Loaded>
  );
}

function UpcomingTable({ rows }: { rows: Upcoming[] }) {
  if (rows.length === 0) return <Empty>No open deadlines.</Empty>;
  return (
    <Table caption="Upcoming deadlines" head={["Ref", "Obligation", "Asset", "Owner", "Due", "Status"]}>
      {rows.map((r) => (
        <tr key={r.id}>
          <Td>{r.ref}</Td>
          <Td strong>
            <Link href={`/uecs/obligations/${r.id}`} className="underline underline-offset-2">
              {r.title}
            </Link>
          </Td>
          <Td>{r.assetLabel}</Td>
          <Td>{r.responsibleLabel}</Td>
          <Td className="tabular-nums">{formatDate(r.dueDate)}</Td>
          <Td>
            <Pill status={r.status} />
          </Td>
        </tr>
      ))}
    </Table>
  );
}

const WAITING: { key: string; label: string; href: string }[] = [
  { key: "obligationsToReview", label: "Obligations to review", href: "/uecs/obligations?status=awaiting_review" },
  { key: "assessmentsToReview", label: "Applicability decisions to review", href: "/uecs/applicability?approvalState=in_review" },
  { key: "actionsToVerify", label: "Actions to verify", href: "/uecs/actions?status=awaiting_verification" },
  { key: "submissionsToApprove", label: "Submissions to approve", href: "/uecs/submissions" },
  { key: "toReassess", label: "Decisions to look at again", href: "/uecs/applicability?needsReassessment=1" },
  { key: "repliesOwed", label: "Replies owed to regulators", href: "/uecs/correspondence" },
];

function ManagerQueue() {
  const { api } = useUecs();
  const [res, reload] = useLoad(() => api.get<ManagerView>("/dashboards/manager"), []);
  return (
    <Loaded resource={res} reload={reload}>
      {(d) => (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {WAITING.map((w) => (
              <Link key={w.key} href={w.href} className="rounded-lg focus-visible:outline-2 focus-visible:outline-primary-700">
                <Tile label={w.label} value={d.waiting[w.key] ?? 0} />
              </Link>
            ))}
          </div>
          <Section title="Late and still open" id="late">
            {d.late.length === 0 ? (
              <Empty>Nothing is late.</Empty>
            ) : (
              <Table caption="Late obligations" head={["Ref", "Obligation", "Owner", "Due", "Days late"]}>
                {d.late.map((r) => (
                  <tr key={r.id}>
                    <Td>{r.ref}</Td>
                    <Td strong>
                      <Link href={`/uecs/obligations/${r.id}`} className="underline underline-offset-2">
                        {r.title}
                      </Link>
                    </Td>
                    <Td>{r.responsibleLabel}</Td>
                    <Td>{formatDate(r.dueDate)}</Td>
                    <Td className="tabular-nums">{r.daysLate}</Td>
                  </tr>
                ))}
              </Table>
            )}
          </Section>
          <Section title="Permits to renew" id="permits">
            {d.expiring.length === 0 ? (
              <Empty>No permit is due for renewal.</Empty>
            ) : (
              <Table caption="Permits near expiry" head={["Ref", "Permit", "Expires", "Days left"]}>
                {d.expiring.map((r) => (
                  <tr key={r.id}>
                    <Td>{r.ref}</Td>
                    <Td strong>
                      <Link href={`/uecs/permits/${r.id}`} className="underline underline-offset-2">
                        {r.title}
                      </Link>
                    </Td>
                    <Td>{formatDate(r.expiryDate)}</Td>
                    <Td className="tabular-nums">{r.daysToExpiry < 0 ? "Expired" : r.daysToExpiry}</Td>
                  </tr>
                ))}
              </Table>
            )}
          </Section>
          <Section title="Assigned to me" id="mine">
            <MineTable rows={d.mine} />
          </Section>
        </div>
      )}
    </Loaded>
  );
}

function MineTable({ rows }: { rows: ManagerView["mine"] }) {
  if (rows.length === 0) return <Empty>Nothing is assigned to you.</Empty>;
  return (
    <Table caption="My obligations" head={["Ref", "Obligation", "Due", "Status"]}>
      {rows.map((r) => (
        <tr key={r.id}>
          <Td>{r.ref}</Td>
          <Td strong>
            <Link href={`/uecs/obligations/${r.id}`} className="underline underline-offset-2">
              {r.title}
            </Link>
          </Td>
          <Td>{formatDate(r.dueDate)}</Td>
          <Td>
            <Pill status={r.status} />
          </Td>
        </tr>
      ))}
    </Table>
  );
}

/** People who work on assigned items only (contractors, officers without the dashboard) see their own list. */
function MyWork() {
  const { api } = useUecs();
  const [res, reload] = useLoad(() => api.get<Page<{ id: string; ref: string; title: string; dueDate: string | null; status: string }>>("/obligations?mine=true&limit=50"), []);
  const [actions, reloadActions] = useLoad(() => api.get<Page<{ id: string; ref: string; title: string; dueDate: string; status: string }>>("/actions?mine=true&limit=50"), []);
  return (
    <div className="space-y-6">
      <PageTitle title="My work">What is assigned to you, soonest first.</PageTitle>
      <Section title="Obligations" id="my-obligations">
        <Loaded resource={res} reload={reload} empty={(d) => (d.total === 0 ? "Nothing is assigned to you." : null)}>
          {(d) => <MineTable rows={d.rows} />}
        </Loaded>
      </Section>
      <Card title="Corrective actions">
        <Loaded resource={actions} reload={reloadActions} empty={(d) => (d.total === 0 ? "No actions are assigned to you." : null)}>
          {(d) => (
            <Table caption="My corrective actions" head={["Ref", "Action", "Due", "Status"]}>
              {d.rows.map((r) => (
                <tr key={r.id}>
                  <Td>{r.ref}</Td>
                  <Td strong>
                    <Link href={`/uecs/actions/${r.id}`} className="underline underline-offset-2">
                      {r.title}
                    </Link>
                  </Td>
                  <Td>{formatDate(r.dueDate)}</Td>
                  <Td>
                    <Pill status={r.status} />
                  </Td>
                </tr>
              ))}
            </Table>
          )}
        </Loaded>
      </Card>
    </div>
  );
}
