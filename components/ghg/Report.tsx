"use client";

import { useCallback, useState } from "react";
import { Loaded, useResource } from "@/components/dashboard/resource";
import { Alert, Button, TextAreaField } from "@/components/ui/form";
import { ghg, STATUS_LABELS, type SectionText } from "@/lib/ghg";
import { getToken } from "@/lib/session";
import { CompanyGate } from "./CompanyGate";
import { useGhg } from "./GhgContext";
import { defaultQuarter, PageTitle, QuarterPicker, ReadOnlyNotice } from "./ui";

/** The written answers of the nine report sections. The tables and charts of the report come from the figures, never from typing. */
export function Report() {
  return <CompanyGate>{(companyId) => <Inner companyId={companyId} />}</CompanyGate>;
}

function Inner({ companyId }: { companyId: string }) {
  const { company, canWrite } = useGhg();
  const [{ year, quarter }, setPeriod] = useState(defaultQuarter);
  const load = useCallback(async (t: string) => {
    const [sections, view] = await Promise.all([ghg.sections(t, companyId, year, quarter), ghg.quarter(t, companyId, year, quarter)]);
    return { sections, status: view.status, year, quarter };
  }, [companyId, year, quarter]);
  const [res, reload] = useResource(load);

  return (
    <div>
      <PageTitle eyebrow={company?.name} title={`Q${quarter} ${year} report text`}>
        The sentences NUPRC&apos;s guidance asks for. Leave a box empty if it does not apply. Nothing is filled in for you.
      </PageTitle>
      <QuarterPicker year={year} quarter={quarter} onChange={(y, q) => setPeriod({ year: y, quarter: q })} />
      <ReadOnlyNotice />
      <Loaded resource={res} reload={reload}>
        {(d) => {
          const locked = !["not_started", "in_progress"].includes(d.status);
          return (
            <div>
              {locked && <div className="mb-4"><Alert>This quarter is {STATUS_LABELS[d.status].toLowerCase()}, so the text is locked. Ask for it to be returned to edit it.</Alert></div>}
              <ul className="space-y-4">
                {d.sections.map((s) => (
                  <li key={`${d.year}-${d.quarter}-${s.fieldId}`}>
                    <Section s={s} companyId={companyId} year={d.year} quarter={d.quarter} disabled={locked || !canWrite} />
                  </li>
                ))}
              </ul>
            </div>
          );
        }}
      </Loaded>
    </div>
  );
}

function Section({ s, companyId, year, quarter, disabled }: { s: SectionText; companyId: string; year: number; quarter: number; disabled: boolean }) {
  const [text, setText] = useState(s.text);
  const [saved, setSaved] = useState(s.text);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const dirty = text !== saved;

  async function save() {
    const token = getToken();
    if (!token) return;
    setBusy(true);
    setError("");
    try {
      await ghg.saveSection(token, companyId, year, quarter, s.fieldId, text);
      setSaved(text);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-lg bg-white p-5">
      <TextAreaField label={s.label} name={s.fieldId} rows={4} value={text} disabled={disabled} onChange={(e) => setText(e.target.value)} hint={`From: ${s.clause}`} error={error || undefined} />
      {!disabled && (
        <div className="mt-3 flex items-center gap-4">
          <div className="w-40"><Button variant={dirty ? "ghg" : "secondary"} onClick={save} loading={busy} loadingLabel="Saving" disabled={!dirty}>Save</Button></div>
          <p className="text-sm text-gray-700" role="status">{dirty ? "Not saved yet" : saved ? "Saved" : ""}</p>
        </div>
      )}
    </div>
  );
}
