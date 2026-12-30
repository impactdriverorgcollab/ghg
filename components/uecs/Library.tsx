"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { BackLink, Card, Empty, Facts, FilterSelect, Loaded, Notice, Pager, PageTitle, Pill, SearchBar, Table, Td, useLoad } from "./kit";
import { AssessmentForm } from "./Applicability";
import { Button } from "@/components/ui/form";
import { ChangeSummaryCard } from "./Assist";
import { useUecs } from "./UecsContext";
import { formatDate, words, type Page } from "@/lib/uecs";

interface Requirement {
  id: string;
  requirementKey: string;
  version: number;
  title: string;
  instrument: string;
  regulator: string | null;
  section: string | null;
  frequency: string;
  submissionRequired: boolean;
  assessments?: number;
  assessed?: boolean;
  approved?: boolean;
  needsReassessment?: boolean;
}

export function Library() {
  const { api, can } = useUecs();
  const params = useSearchParams();
  const [q, setQ] = useState("");
  const [regulator, setRegulator] = useState("");
  const [frequency, setFrequency] = useState("");
  const [coverage, setCoverage] = useState(params.get("coverage") ?? "");
  const [offset, setOffset] = useState(0);
  const limit = 50;
  const query = new URLSearchParams({ limit: String(limit), offset: String(offset), ...(q ? { q } : {}), ...(regulator ? { regulator } : {}), ...(frequency ? { frequency } : {}), ...(coverage ? { coverage } : {}) }).toString();
  const [res, reload] = useLoad(() => api.get<Page<Requirement>>(`/library?${query}`), [query]);
  return (
    <div>
      <PageTitle title="Regulatory library">
        The laws, regulations, guidelines and templates that apply to upstream operators, kept by Impact Driver and checked before they are released. Choose a requirement to decide whether it applies to you.
      </PageTitle>
      <Notice>
        The library records what each instrument says and what you decided about it. It is not legal advice. Check the source before you rely on a requirement.
      </Notice>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <SearchBar value={q} onChange={(v) => { setQ(v); setOffset(0); }} placeholder="Search the library" />
        <FilterSelect label="Regulator" value={regulator} onChange={(v) => { setRegulator(v); setOffset(0); }} options={[{ value: "nuprc", label: "NUPRC" }, { value: "nosdra", label: "NOSDRA" }, { value: "other", label: "Other" }]} />
        <FilterSelect label="How often" value={frequency} onChange={(v) => { setFrequency(v); setOffset(0); }} options={["once", "annual", "semi_annual", "quarterly", "monthly", "weekly", "daily", "event_driven", "continuous"].map((v) => ({ value: v, label: words(v) }))} />
        {can("applicability.assess", "view.all") && <FilterSelect label="Your decisions" value={coverage} onChange={(v) => { setCoverage(v); setOffset(0); }} options={[{ value: "unassessed", label: "Not yet assessed" }]} />}
      </div>
      <Loaded resource={res} reload={reload} empty={(d) => (d.total === 0 ? <>{q || regulator || frequency || coverage ? "Nothing matches that search." : "The library has no released requirements yet. Impact Driver's regulatory team releases them after review. You will be told when they are available."}</> : null)}>
        {(d) => (
          <>
            <Table caption="Requirements" head={["Requirement", "Instrument", "Regulator", "How often", "Your decision"]}>
              {d.rows.map((r) => (
                <tr key={r.id}>
                  <Td strong>
                    <Link href={`/uecs/library/${r.id}`} className="underline underline-offset-2">{r.title}</Link>
                    {r.section && <span className="block text-sm font-normal text-gray-700">{r.section}</span>}
                  </Td>
                  <Td>{r.instrument}</Td>
                  <Td>{r.regulator}</Td>
                  <Td>{words(r.frequency)}</Td>
                  <Td>{r.needsReassessment ? <Pill status="pending_review" label="Look again" /> : r.assessed ? <Pill status={r.approved ? "approved" : "in_review"} label={r.approved ? "Decided" : "Waiting for review"} /> : <span className="text-gray-700">Not assessed</span>}</Td>
                </tr>
              ))}
            </Table>
            <Pager total={d.total} limit={limit} offset={offset} onChange={setOffset} />
          </>
        )}
      </Loaded>
    </div>
  );
}

interface RequirementDetail extends Requirement {
  requirementText: string;
  applicabilityCriteria: string | null;
  assetStatuses: string[];
  activityTypes: string[];
  deadlineNote: string | null;
  evidenceRequired: string | null;
  submissionTo: string | null;
  effectiveFrom: string | null;
  effectiveTo: string | null;
  status: string;
  changeNote: string | null;
  sourceNote: string | null;
  instrumentReference: string | null;
  versions: { id: string; version: number; status: string; effectiveFrom: string | null; effectiveTo: string | null; changeNote: string | null }[];
}

export function RequirementDetail({ id }: { id: string }) {
  const { api, can, state } = useUecs();
  const staff = state.kind === "ready" && state.me.platformAdmin;
  const [assessing, setAssessing] = useState(false);
  const [res, reload] = useLoad(() => api.root.get<RequirementDetail>(`/library/requirements/${id}`), [id]);
  const [mine, reloadMine] = useLoad(() => api.get<Page<{ id: string; requirementKey: string; assetLabel: string | null; status: string; approvalState: string; needsReassessment: boolean }>>(`/applicability?limit=100`), [id]);
  return (
    <div>
      <BackLink href="/uecs/library">Regulatory library</BackLink>
      <Loaded resource={res} reload={reload}>
        {(r) => (
          <div className="space-y-4">
            <PageTitle title={r.title} eyebrow={`${r.instrument}${r.section ? `, ${r.section}` : ""}`} action={<Pill status={r.status} />} />
            {r.status === "superseded" && <Notice tone="warn">A newer version of this requirement has replaced this one. It is shown for the periods it applied to.</Notice>}
            <Card title="What it requires">
              <p className="whitespace-pre-line text-base text-gray-900">{r.requirementText}</p>
            </Card>
            <Card title="Details">
              <Facts
                items={[
                  { label: "Regulator", value: r.regulator },
                  { label: "Instrument", value: `${r.instrument}${r.instrumentReference ? ` (${r.instrumentReference})` : ""}` },
                  { label: "How often", value: words(r.frequency) },
                  { label: "Deadline", value: r.deadlineNote },
                  { label: "Evidence expected", value: r.evidenceRequired },
                  { label: "Submitted to the regulator", value: r.submissionRequired ? `Yes${r.submissionTo ? `, to ${r.submissionTo}` : ""}` : "No" },
                  { label: "Applies to asset status", value: r.assetStatuses.map(words).join(", ") },
                  { label: "Applies to activities", value: r.activityTypes.join(", ") },
                  { label: "How to tell if it applies", value: r.applicabilityCriteria },
                  { label: "In force from", value: formatDate(r.effectiveFrom) },
                  { label: "In force until", value: formatDate(r.effectiveTo) },
                  { label: "Version", value: r.version },
                  { label: "Source", value: r.sourceNote },
                ]}
              />
            </Card>
            {r.versions.length > 1 && (
              <Card title="Versions">
                <ul className="space-y-2 text-base text-gray-900">
                  {r.versions.map((v) => (
                    <li key={v.id}>
                      {v.id === id ? <span className="font-semibold">Version {v.version}</span> : <Link href={`/uecs/library/${v.id}`} className="font-semibold underline underline-offset-2">Version {v.version}</Link>} <Pill status={v.status} />
                      {v.changeNote ? ` ${v.changeNote}` : ""}
                    </li>
                  ))}
                </ul>
              </Card>
            )}
            {staff && r.version > 1 && <ChangeSummaryCard requirementId={id} />}
            <Card title="Your decisions">
              <Loaded resource={mine} reload={reloadMine}>
                {(m) => {
                  const list = m.rows.filter((a) => a.requirementKey === r.requirementKey);
                  return list.length === 0 ? (
                    <p className="text-base text-gray-700">You have not decided whether this applies to you yet.</p>
                  ) : (
                    <ul className="space-y-2 text-base text-gray-900">
                      {list.map((a) => (
                        <li key={a.id}>
                          <Link href={`/uecs/applicability/${a.id}`} className="font-semibold underline underline-offset-2">{a.assetLabel ?? "All assets"}</Link> <Pill status={a.status} /> <Pill status={a.approvalState} />
                          {a.needsReassessment && " Needs another look."}
                        </li>
                      ))}
                    </ul>
                  );
                }}
              </Loaded>
              {can("applicability.assess") && r.status === "approved" && !assessing && (
                <div className="mt-4 max-w-64">
                  <Button onClick={() => setAssessing(true)}>Decide if it applies</Button>
                </div>
              )}
              {assessing && (
                <div className="mt-4">
                  <AssessmentForm requirementId={id} onCancel={() => setAssessing(false)} onSaved={() => { setAssessing(false); reloadMine(); }} />
                </div>
              )}
            </Card>
            {!r.requirementText && <Empty>No text.</Empty>}
          </div>
        )}
      </Loaded>
    </div>
  );
}
