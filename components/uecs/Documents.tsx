"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { Alert, Button, SelectField, TextField } from "@/components/ui/form";
import { BackLink, Card, Facts, FileButton, FilterSelect, Loaded, Pager, PageTitle, Pill, SearchBar, Steps, Table, Td, useLoad } from "./kit";
import { useUecs } from "./UecsContext";
import { formatDate, formatDateTime, words, type Page } from "@/lib/uecs";

const CATEGORIES = ["regulations_guidelines", "permits_approvals", "environmental_studies", "environmental_management_plans", "monitoring_reports", "laboratory_reports", "inspection_reports", "audit_reports", "regulatory_submissions", "regulator_correspondence", "training_competency", "contractor_evidence", "corrective_action_evidence", "other"].map((v) => ({ value: v, label: words(v) }));

interface Doc {
  id: string;
  title: string;
  category: string;
  fileName: string | null;
  currentVersion: number;
  accessLevel: string;
  approvalStatus: string;
  updatedAt: string;
  ownerLabel: string | null;
  linkCount: number;
  tags: string[];
  description: string | null;
  documentDate: string | null;
  sizeBytes: number | null;
  versions: { versionNo: number; fileName: string; sizeBytes: number; uploadedAt: string; uploadedByLabel: string | null; note: string | null; sha256: string }[];
  links: { entityType: string; entityId: string }[];
}

const size = (n: number | null) => (n === null ? "" : n > 1_048_576 ? `${(n / 1_048_576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
const LINK_PATH: Record<string, string> = { obligation: "obligations", permit: "permits", audit: "audits", non_compliance: "non-compliances", corrective_action: "actions", submission: "submissions", correspondence: "correspondence" };

export function Documents() {
  const { api, can } = useUecs();
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
  const [offset, setOffset] = useState(0);
  const [adding, setAdding] = useState(false);
  const limit = 50;
  const query = new URLSearchParams({ limit: String(limit), offset: String(offset), ...(q ? { q } : {}), ...(category ? { category } : {}) }).toString();
  const [res, reload] = useLoad(() => api.get<Page<Doc>>(`/documents?${query}`), [query]);
  return (
    <div>
      <PageTitle title="Documents and evidence" action={can("documents.upload", "documents.manage") && !adding ? <div className="w-full sm:w-52"><Button onClick={() => setAdding(true)}>Upload a document</Button></div> : undefined}>
        Permits, reports, certificates and proof of work. A new file never replaces an old one: it becomes a new version, and every version stays on record.
      </PageTitle>
      {adding && <Card title="Upload a document"><UploadForm onCancel={() => setAdding(false)} onDone={() => { setAdding(false); reload(); }} /></Card>}
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <SearchBar value={q} onChange={(v) => { setQ(v); setOffset(0); }} placeholder="Search by title, file or tag" />
        <FilterSelect label="Type" value={category} onChange={(v) => { setCategory(v); setOffset(0); }} options={CATEGORIES} />
      </div>
      <Loaded resource={res} reload={reload} empty={(d) => (d.total === 0 ? (q || category ? "Nothing matches that search." : "No documents yet.") : null)}>
        {(d) => (
          <>
            <Table caption="Documents" head={["Document", "Type", "File", "Version", "Updated", "Access"]}>
              {d.rows.map((r) => (
                <tr key={r.id}>
                  <Td strong><Link href={`/uecs/documents/${r.id}`} className="underline underline-offset-2">{r.title}</Link></Td>
                  <Td>{words(r.category)}</Td>
                  <Td>{r.fileName}</Td>
                  <Td className="tabular-nums">{r.currentVersion}</Td>
                  <Td>{formatDate(r.updatedAt)}</Td>
                  <Td>{r.accessLevel === "restricted" ? <Pill status="pending" label="Restricted" /> : "Organisation"}</Td>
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

function UploadForm({ onDone, onCancel }: { onDone: () => void; onCancel: () => void }) {
  const { api, can } = useUecs();
  const input = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("other");
  const [access, setAccess] = useState("organisation");
  const [tags, setTags] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit() {
    const file = input.current?.files?.[0];
    if (!file) return setError("Choose a file first.");
    setBusy(true);
    setError("");
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("title", title || file.name);
      form.append("category", category);
      form.append("accessLevel", access);
      form.append("tags", tags);
      await api.upload("/documents", form);
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-4">
      {error && <Alert>{error}</Alert>}
      <div>
        <label htmlFor="doc-file" className="mb-1 block text-base font-semibold text-gray-900">File</label>
        <input ref={input} id="doc-file" type="file" className="block min-h-11 w-full text-base text-gray-900 file:mr-3 file:min-h-11 file:rounded-lg file:border file:border-gray-500 file:bg-white file:px-4 file:font-semibold" />
        <p className="mt-1 text-sm text-gray-700">Up to 20 MB. Files are checked for viruses and stored encrypted.</p>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <TextField label="Title" name="title" optional value={title} onChange={(e) => setTitle(e.target.value)} hint="The file name is used if you leave this empty." />
        <SelectField label="Type" name="category" value={category} onChange={(e) => setCategory(e.target.value)}>{CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}</SelectField>
        <TextField label="Tags" name="tags" optional value={tags} onChange={(e) => setTags(e.target.value)} hint="Separate with commas." />
        {can("documents.restricted") && (
          <SelectField label="Who can open it" name="access" value={access} onChange={(e) => setAccess(e.target.value)}>
            <option value="organisation">Everyone in the organisation</option>
            <option value="restricted">Only people with access to restricted documents</option>
          </SelectField>
        )}
      </div>
      <div className="flex flex-wrap gap-3">
        <div className="w-full sm:w-44"><Button onClick={submit} loading={busy} loadingLabel="Uploading">Upload</Button></div>
        <div className="w-full sm:w-32"><Button variant="secondary" onClick={onCancel}>Cancel</Button></div>
      </div>
    </div>
  );
}

export function DocumentDetail({ id }: { id: string }) {
  const { api, can } = useUecs();
  const [res, reload] = useLoad(() => api.get<Doc>(`/documents/${id}`), [id]);
  const input = useRef<HTMLInputElement>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function newVersion() {
    const file = input.current?.files?.[0];
    if (!file) return setError("Choose a file first.");
    setBusy(true);
    setError("");
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("note", note);
      await api.upload(`/documents/${id}/versions`, form);
      setNote("");
      if (input.current) input.current.value = "";
      reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div>
      <BackLink href="/uecs/documents">All documents</BackLink>
      <Loaded resource={res} reload={reload}>
        {(d) => (
          <div className="space-y-4">
            <PageTitle title={d.title} eyebrow={words(d.category)} action={d.approvalStatus !== "not_required" ? <Pill status={d.approvalStatus} /> : undefined}>{d.fileName} {d.sizeBytes ? `(${size(d.sizeBytes)})` : ""}</PageTitle>
            <div className="max-w-56"><FileButton path={`/documents/${id}/download`} label="Download the latest version" variant="primary" /></div>
            <Steps
              steps={[
                { key: "approved", label: "Approve this version", variant: "primary", hidden: !can("documents.manage") || d.approvalStatus === "approved", note: "optional", noteLabel: "Comment" },
                { key: "rejected", label: "Reject this version", hidden: !can("documents.manage") || d.approvalStatus === "rejected", note: "required", noteLabel: "Why" },
              ]}
              run={async (key, body) => {
                await api.post(`/documents/${id}/decision`, { decision: key, comment: body.note });
                reload();
              }}
            />
            <Card title="Details">
              <Facts items={[{ label: "Owner", value: d.ownerLabel }, { label: "Document date", value: formatDate(d.documentDate) }, { label: "Who can open it", value: d.accessLevel === "restricted" ? "Restricted" : "Everyone in the organisation" }, { label: "Tags", value: d.tags.join(", ") }, { label: "Description", value: d.description }]} />
            </Card>
            {d.links.length > 0 && (
              <Card title="Used as evidence for">
                <ul className="space-y-1 text-base text-gray-900">
                  {d.links.map((l) => (
                    <li key={`${l.entityType}${l.entityId}`}>
                      {LINK_PATH[l.entityType] ? <Link href={`/uecs/${LINK_PATH[l.entityType]}/${l.entityId}`} className="underline underline-offset-2">{words(l.entityType)}</Link> : words(l.entityType)}
                    </li>
                  ))}
                </ul>
              </Card>
            )}
            <Card title="Versions">
              <ul className="divide-y divide-gray-200">
                {d.versions.map((v) => (
                  <li key={v.versionNo} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <div className="min-w-0">
                      <p className="font-semibold text-gray-900">Version {v.versionNo}: {v.fileName}</p>
                      <p className="text-sm text-gray-700">{formatDateTime(v.uploadedAt)}{v.uploadedByLabel ? ` by ${v.uploadedByLabel}` : ""}, {size(v.sizeBytes)}{v.note ? `. ${v.note}` : ""}</p>
                      <p className="break-all text-xs text-gray-600">Checksum {v.sha256}</p>
                    </div>
                    <div className="w-40"><FileButton path={`/documents/${id}/download?version=${v.versionNo}`} label="Download" /></div>
                  </li>
                ))}
              </ul>
              {can("documents.upload", "documents.manage") && (
                <div className="mt-4 space-y-3 rounded-lg bg-canvas p-3">
                  <h3 className="text-base font-semibold text-gray-900">Replace with a new version</h3>
                  {error && <Alert>{error}</Alert>}
                  <input ref={input} type="file" aria-label="New version file" className="block min-h-11 w-full text-base text-gray-900 file:mr-3 file:min-h-11 file:rounded-lg file:border file:border-gray-500 file:bg-white file:px-4 file:font-semibold" />
                  <TextField label="What changed" name="note" optional value={note} onChange={(e) => setNote(e.target.value)} />
                  <div className="w-full sm:w-52"><Button onClick={newVersion} loading={busy} loadingLabel="Uploading">Upload new version</Button></div>
                </div>
              )}
            </Card>
          </div>
        )}
      </Loaded>
    </div>
  );
}
