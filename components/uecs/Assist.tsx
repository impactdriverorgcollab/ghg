"use client";

import { useState } from "react";
import { Alert, Button, SelectField } from "@/components/ui/form";
import { Card, Notice, Table, Td, useLoad } from "./kit";
import { useUecs } from "./UecsContext";
import { UecsFailure, formatDate, words, type Page, type Row } from "@/lib/uecs";

interface Reading {
  details: { permitNumber: string | null; issuingAuthority: string | null; issueDate: string | null; expiryDate: string | null };
  conditions: { conditionNo: string | null; title: string; conditionText: string; frequency: string; evidenceRequired: string | null; submissionRequired: boolean }[];
  note: string;
}

const failure = (e: unknown) => (e instanceof UecsFailure ? e.message : "Something went wrong. Try again.");

/**
 * On a permit: have the system read an uploaded permit (a PDF, or a photograph or scan) and suggest its conditions. Nothing is saved until
 * the person has read the suggestions, ticked the ones that are right and chosen to add them. Shown only to people who manage permits.
 */
export function ReadPermitCard({ permitId, onAdded }: { permitId: string; onAdded: () => void }) {
  const { api, can } = useUecs();
  const [status] = useLoad(() => api.get<{ available: boolean; allowedByOrganisation: boolean }>("/assist/status"), []);
  const [files] = useLoad(() => api.get<Page<Row>>(`/documents?entityType=permit&entityId=${permitId}&limit=100`), [permitId]);
  const [docId, setDocId] = useState("");
  const [reading, setReading] = useState<Reading | null>(null);
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [added, setAdded] = useState(0);

  if (!can("permits.manage") || status.kind !== "ok" || !status.data.available) return null;
  const rows = files.kind === "ok" ? files.data.rows : [];

  async function read() {
    if (busy || !docId) return;
    setBusy(true);
    setError("");
    setAdded(0);
    try {
      const r = await api.post<Reading>(`/documents/${docId}/read-permit`, {});
      setReading(r);
      setPicked(new Set(r.conditions.map((_, i) => i)));
    } catch (e) {
      setError(failure(e));
    } finally {
      setBusy(false);
    }
  }
  async function add() {
    if (busy || !reading) return;
    setBusy(true);
    setError("");
    let n = 0;
    try {
      for (const i of [...picked].sort((a, b) => a - b)) {
        const c = reading.conditions[i]!;
        await api.post("/r/permit_conditions", { permitId, conditionNo: c.conditionNo ?? undefined, title: c.title, conditionText: c.conditionText, frequency: c.frequency, evidenceRequired: c.evidenceRequired ?? undefined, submissionRequired: c.submissionRequired });
        n++;
      }
      setAdded(n);
      setReading(null);
      onAdded();
    } catch (e) {
      setError(`${n > 0 ? `${n} added before this stopped. ` : ""}${failure(e)}`);
      if (n > 0) onAdded();
    } finally {
      setBusy(false);
    }
  }
  const toggle = (i: number) =>
    setPicked((p) => {
      const next = new Set(p);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });

  return (
    <Card title="Read the permit for me">
      <div className="space-y-4">
        <p className="text-base text-gray-900">The system can read an uploaded permit and suggest its conditions. It only suggests. You check each one against the original before adding it, and nothing is saved until you do.</p>
        {!status.data.allowedByOrganisation && <Notice tone="warn">Your organisation has not allowed this. An administrator can allow it in the organisation settings. The document is sent to an outside reading service, so this is off until then.</Notice>}
        {error && <Alert>{error}</Alert>}
        {added > 0 && <Alert tone="success">{added} condition{added === 1 ? "" : "s"} added. Check the wording and the dates.</Alert>}
        {status.data.allowedByOrganisation && (
          <>
            {rows.length === 0 ? (
              <p className="text-base text-gray-700">Upload the permit as evidence first, then it can be read.</p>
            ) : (
              <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-[1fr_auto]">
                <SelectField label="Document to read" name="doc" value={docId} onChange={(e) => setDocId(e.target.value)}>
                  <option value="">Choose a document</option>
                  {rows.map((d) => <option key={String(d.id)} value={String(d.id)}>{String(d.title)}</option>)}
                </SelectField>
                <div className="sm:w-44"><Button onClick={read} loading={busy && !reading} loadingLabel="Reading" disabled={!docId}>Read this document</Button></div>
              </div>
            )}
          </>
        )}
        {reading && (
          <div className="space-y-4">
            <Notice>{reading.note}</Notice>
            <dl className="grid grid-cols-1 gap-2 text-base text-gray-900 sm:grid-cols-2">
              <div><dt className="text-sm text-gray-700">Permit number read</dt><dd>{reading.details.permitNumber ?? "Not found"}</dd></div>
              <div><dt className="text-sm text-gray-700">Issuing authority read</dt><dd>{reading.details.issuingAuthority ?? "Not found"}</dd></div>
              <div><dt className="text-sm text-gray-700">Issue date read</dt><dd>{reading.details.issueDate ? formatDate(reading.details.issueDate) : "Not found"}</dd></div>
              <div><dt className="text-sm text-gray-700">Expiry date read</dt><dd>{reading.details.expiryDate ? formatDate(reading.details.expiryDate) : "Not found"}</dd></div>
            </dl>
            {reading.conditions.length === 0 ? (
              <p className="text-base text-gray-900">No conditions were found in this document.</p>
            ) : (
              <>
                <Table caption="Suggested conditions" head={["Add", "No.", "Condition", "How often"]}>
                  {reading.conditions.map((c, i) => (
                    <tr key={i}>
                      <Td>
                        <label className="flex min-h-11 min-w-11 items-center justify-center">
                          <input type="checkbox" className="size-5 accent-primary-700" checked={picked.has(i)} onChange={() => toggle(i)} aria-label={`Add condition ${c.conditionNo ?? i + 1}`} />
                        </label>
                      </Td>
                      <Td>{c.conditionNo ?? ""}</Td>
                      <Td><span className="font-semibold">{c.title}</span><span className="mt-1 block whitespace-pre-line">{c.conditionText}</span></Td>
                      <Td>{words(c.frequency)}</Td>
                    </tr>
                  ))}
                </Table>
                <div className="max-w-64"><Button onClick={add} loading={busy} loadingLabel="Adding" disabled={picked.size === 0}>Add {picked.size} selected condition{picked.size === 1 ? "" : "s"}</Button></div>
              </>
            )}
          </div>
        )}
      </div>
    </Card>
  );
}

/** For Impact Driver staff: a suggested plain summary of what changed in a new version of a requirement. A person checks it against the instrument. */
export function ChangeSummaryCard({ requirementId }: { requirementId: string }) {
  const { api } = useUecs();
  const [out, setOut] = useState<{ summary: string; changedFields: string[]; note: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function go() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      setOut(await api.root.post(`/library/requirements/${requirementId}/summarise-change`, {}));
    } catch (e) {
      setError(failure(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Card title="Suggested summary of the change">
      <div className="space-y-3">
        {error && <Alert>{error}</Alert>}
        {out ? (
          <>
            <p className="text-base text-gray-900">{out.summary}</p>
            {out.changedFields.length > 0 && <p className="text-sm text-gray-700">Parts that changed: {out.changedFields.map(words).join(", ")}.</p>}
            <Notice>{out.note}</Notice>
          </>
        ) : (
          <div className="max-w-64"><Button variant="secondary" onClick={go} loading={busy} loadingLabel="Reading">Suggest a summary</Button></div>
        )}
      </div>
    </Card>
  );
}
