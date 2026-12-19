"use client";

import Link from "next/link";
import { useState } from "react";
import { Alert, Button } from "@/components/ui/form";
import { BackLink, Card, FilterSelect, Loaded, Notice, Pager, PageTitle, Pill, Table, Td, useLoad } from "./kit";
import { useUecs } from "./UecsContext";
import type { Page, Row } from "@/lib/uecs";

interface Suggestion {
  requirementId: string;
  requirementTitle: string;
  instrument: string;
  section: string | null;
  assetId: string;
  assetName: string;
  confidence: "applies" | "not_applies" | "unclear";
  reasons: string[];
  criteria: string | null;
}
interface Result { counts: { applies: number; not_applies: number; unclear: number }; total: number; rows: Suggestion[] }

const LABEL = { applies: "Looks like it applies", not_applies: "Looks like it does not apply", unclear: "Read it and decide" } as const;
const PILL = { applies: "applicable", not_applies: "not_applicable", unclear: "pending_review" } as const;

/** Suggestions from matching the library to your assets. Nothing is decided until a person accepts, and a second person still reviews. */
export function Suggestions() {
  const { api } = useUecs();
  const [asset, setAsset] = useState("");
  const [confidence, setConfidence] = useState("");
  const [offset, setOffset] = useState(0);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const limit = 50;
  const query = new URLSearchParams({ limit: String(limit), offset: String(offset), ...(asset ? { assetId: asset } : {}), ...(confidence ? { confidence } : {}) }).toString();
  const [res, reload] = useLoad(() => api.get<Result>(`/applicability/suggestions?${query}`), [query]);
  const [assets] = useLoad(() => api.get<Page<Row>>("/r/assets?limit=200").catch(() => ({ rows: [], total: 0 }) as Page<Row>), []);

  async function use(s: Suggestion) {
    setError("");
    setMessage("");
    try {
      await api.post("/applicability/suggestions", { requirementId: s.requirementId, assetId: s.assetId });
      setMessage(`A draft decision was created for "${s.requirementTitle}" at ${s.assetName}. Check it, then send it for review.`);
      reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
      reload();
    }
  }
  async function createAllDrafts(n: number) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const r = await api.post<{ created: number }>("/applicability/suggestions/all", { assetId: asset || undefined });
      setMessage(`${r.created} draft decisions were created${r.created < n ? ". Choose the button again for the rest" : ""}. Each one still needs your check and a second person's review.`);
      reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <BackLink href="/uecs/applicability">Applicability register</BackLink>
      <PageTitle title="Suggested decisions">
        We compare what each requirement in the library covers (asset status and activities) with what you have registered for each asset. These are suggestions only. Nothing is decided until you accept one, and a second person still has to review it.
      </PageTitle>
      {message && (
        <div className="mb-4">
          <Alert tone="success">
            {message} <Link href="/uecs/applicability" className="font-semibold underline underline-offset-2">Open the register</Link>
          </Alert>
        </div>
      )}
      {error && (
        <div className="mb-4">
          <Alert>{error}</Alert>
        </div>
      )}
      <Loaded resource={res} reload={reload}>
        {(d) => (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {(["applies", "not_applies", "unclear"] as const).map((k) => (
                <button key={k} type="button" aria-pressed={confidence === k} onClick={() => { setConfidence(confidence === k ? "" : k); setOffset(0); }} className={`min-h-11 rounded-lg p-4 text-left ${confidence === k ? "bg-primary-700 text-white" : "bg-white text-gray-900 hover:bg-gray-100"}`}>
                  <span className="block text-3xl font-semibold tabular-nums">{d.counts[k]}</span>
                  <span className="block text-base">{LABEL[k]}</span>
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {assets.kind === "ok" && assets.data.rows.length > 0 && <FilterSelect label="Asset" value={asset} onChange={(v) => { setAsset(v); setOffset(0); }} options={assets.data.rows.map((a) => ({ value: a.id, label: String(a.name) }))} />}
              {d.counts.applies > 0 && (
                <div className="w-full sm:w-auto sm:min-w-72">
                  <Button variant="secondary" onClick={() => createAllDrafts(d.counts.applies)} loading={busy} loadingLabel="Creating">
                    Create drafts for all that look like they apply
                  </Button>
                </div>
              )}
            </div>
            {d.total === 0 ? (
              <Card title="Nothing to suggest">
                <p className="text-base text-gray-900">
                  Either every requirement already has a decision for these assets, or the library has nothing released yet, or you have not registered an asset. <Link href="/uecs/library" className="font-semibold underline underline-offset-2">Open the library</Link>.
                </p>
              </Card>
            ) : (
              <>
                <Table caption="Suggested decisions" head={["Requirement", "Asset", "Suggestion", "Why", ""]}>
                  {d.rows.map((s) => (
                    <tr key={`${s.requirementId}-${s.assetId}`}>
                      <Td strong>
                        <Link href={`/uecs/library/${s.requirementId}`} className="underline underline-offset-2">{s.requirementTitle}</Link>
                        <span className="block text-sm font-normal text-gray-700">{s.instrument}{s.section ? `, ${s.section}` : ""}</span>
                      </Td>
                      <Td>{s.assetName}</Td>
                      <Td><Pill status={PILL[s.confidence]} label={LABEL[s.confidence]} /></Td>
                      <Td>
                        {s.reasons.map((r, i) => <p key={i} className="text-base text-gray-900 sm:text-sm">{r}</p>)}
                        {s.criteria && <p className="mt-1 text-sm text-gray-700">The library also says: {s.criteria}</p>}
                      </Td>
                      <Td>
                        {s.confidence === "unclear" ? (
                          <Link href={`/uecs/library/${s.requirementId}`} className="inline-flex min-h-11 items-center font-semibold underline underline-offset-2">Decide it yourself</Link>
                        ) : (
                          <button type="button" onClick={() => use(s)} className="min-h-11 rounded-lg border border-gray-500 bg-white px-4 font-semibold text-gray-900 hover:bg-gray-100">Use this suggestion</button>
                        )}
                      </Td>
                    </tr>
                  ))}
                </Table>
                <Pager total={d.total} limit={limit} offset={offset} onChange={setOffset} />
              </>
            )}
            <Notice>A suggestion is only as good as the registers behind it. If the status or the activities of an asset are out of date here, correct them first.</Notice>
          </div>
        )}
      </Loaded>
    </div>
  );
}
