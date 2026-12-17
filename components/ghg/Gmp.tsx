"use client";

import { useCallback, useMemo, useState } from "react";
import { Loaded, useResource } from "@/components/dashboard/resource";
import { Alert, Button, TextAreaField, TextField } from "@/components/ui/form";
import { gmpApi, type GmpItem, type GmpItemField, type GmpView } from "@/lib/ghg";
import { getToken } from "@/lib/session";
import { CompanyGate } from "./CompanyGate";
import { useGhg } from "./GhgContext";
import { FieldGrid, opts, type FieldDef, type Values } from "./LdarForm";
import { YearPicker } from "./LdarOverview";
import { Card, FileButton, PageTitle, ReadOnlyNotice, Section } from "./ui";

const fmt0 = (n: number | null | undefined) => (n === null || n === undefined ? "Not provided" : n.toLocaleString("en-GB", { maximumFractionDigits: 0 }));

function useRun() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const run = async (fn: (t: string) => Promise<unknown>, after?: () => void, message = "Saved.") => {
    const token = getToken();
    if (!token || busy) return;
    setBusy(true);
    setError("");
    setSaved("");
    try {
      await fn(token);
      setSaved(message);
      after?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, saved, run };
}

/** The greenhouse gas emissions management plan, in the ten sections of NUPRC's template. */
export function Gmp() {
  return <CompanyGate>{(companyId) => <Inner companyId={companyId} />}</CompanyGate>;
}

function Inner({ companyId }: { companyId: string }) {
  const { canWrite, company, state } = useGhg();
  const [year, setYear] = useState(new Date().getFullYear());
  const load = useCallback((t: string) => gmpApi.get(t, companyId, year), [companyId, year]);
  const [res, reload] = useResource(load);
  // Keep the last plan on screen while it reloads, so the page does not jump and messages stay.
  const [kept, setKept] = useState<{ key: string; data: GmpView } | null>(null);
  const key = `${companyId}-${year}`;
  if (res.kind === "ok" && kept?.data !== res.data) setKept({ key, data: res.data });
  const view = res.kind === "ok" ? res.data : kept && kept.key === key ? kept.data : null;
  const show = (g: GmpView) => (g.plan ? <Plan g={g} companyId={companyId} year={year} canWrite={canWrite} isApprover={isApprover} reload={reload} /> : <Start companyId={companyId} year={year} canWrite={canWrite} reload={reload} />);
  const isApprover = state.kind === "ready" && (state.access.isAdmin || state.access.roles.some((r) => r.companyId === companyId && r.role === "approver"));
  return (
    <div>
      <PageTitle eyebrow={company?.name} title="Emissions management plan">NUPRC asks every operator for a plan to manage and reduce greenhouse gas and methane emissions, with a five-year roadmap. The emissions figures, the ranked list of main sources and the equipment list come from your inventory. You add the writing, the targets, the projects and who is responsible.</PageTitle>
      {!canWrite && <ReadOnlyNotice />}
      <YearPicker year={year} onChange={setYear} />
      {view && res.kind !== "error" ? show(view) : <Loaded resource={res} reload={reload}>{show}</Loaded>}
    </div>
  );
}

function SettingsForm({ companyId, year, initial, onDone, locked, canWrite }: { companyId: string; year: number; initial: Values; onDone: () => void; locked: boolean; canWrite: boolean }) {
  const [v, setV] = useState<Values>(initial);
  const { busy, error, saved, run } = useRun();
  const fields: FieldDef[] = [
    { key: "baselineYear", label: "Baseline year", type: "number", hint: "The year the inventory is measured against." },
    { key: "thresholdPct", label: "Priority threshold (percent of emissions)", type: "number", hint: "The sources that make up this share of emissions are the priority. NUPRC gives 80 percent as an example." },
    { key: "stage", label: "Stage of operations", type: "select", options: opts(["exploration", "development", "production", "decommissioning"]) },
    { key: "horizonYears", label: "Plan horizon (years)", type: "number" },
  ];
  return (
    <div className="space-y-4">
      <FieldGrid fields={fields} values={v} onChange={(k, val) => setV({ ...v, [k]: val })} disabled={locked || !canWrite} idPrefix="gmp-set" />
      {error && <Alert>{error}</Alert>}
      {saved && <Alert tone="success">{saved}</Alert>}
      {canWrite && !locked && <div className="max-w-48"><Button variant="ghg" loading={busy} loadingLabel="Saving" onClick={() => void run((t) => gmpApi.settings(t, companyId, year, v), onDone)}>Save settings</Button></div>}
    </div>
  );
}

function Start({ companyId, year, canWrite, reload }: { companyId: string; year: number; canWrite: boolean; reload: () => void }) {
  return (
    <Card title={`Start the ${year} plan`} hint="Pick the baseline year and the priority threshold. You can change them later. Nothing is calculated until a baseline year is set.">
      <SettingsForm companyId={companyId} year={year} initial={{ baselineYear: String(year - 1), thresholdPct: "80", stage: "production", horizonYears: "5" }} onDone={reload} locked={false} canWrite={canWrite} />
    </Card>
  );
}

function Plan({ g, companyId, year, canWrite, isApprover, reload }: { g: GmpView; companyId: string; year: number; canWrite: boolean; isApprover: boolean; reload: () => void }) {
  const plan = g.plan!;
  const locked = plan.status === "approved";
  const items = g.items ?? [];
  const d = g.derived!;
  const edit = canWrite && !locked;
  return (
    <div>
      {locked && <div className="mb-4"><Alert tone="success">Approved by {plan.approved_name} on {plan.approved_at?.slice(0, 10)}. The plan is sealed (fingerprint {plan.fingerprint?.slice(0, 16)}) and the PDF comes from the sealed copy.</Alert></div>}
      <Card title="Plan settings"><SettingsForm companyId={companyId} year={year} initial={{ baselineYear: String(plan.baseline_year ?? ""), thresholdPct: String(plan.threshold_pct), stage: plan.stage, horizonYears: String(plan.horizon_years) }} onDone={reload} locked={locked} canWrite={canWrite} /></Card>
      <Card title="Points to look at before approving" hint="Warnings, not blocks. Each names the part of the template behind it.">
        {(g.findings ?? []).length === 0 ? <p className="text-base text-gray-700">Nothing to flag.</p> : (
          <ul className="divide-y divide-gray-200">{g.findings!.map((f, i) => <li key={i} className="py-2"><p className="text-base text-gray-900">{f.message}</p><p className="text-sm text-gray-700">{f.clause}</p></li>)}</ul>
        )}
      </Card>
      {g.sectionDefs.map((s) => (
        <Section key={s.key} title={s.title} id={`gmp-${s.key}`}>
          <SectionBody g={g} sKey={s.key} asks={s.asks} companyId={companyId} year={year} edit={edit} reload={reload} d={d} items={items} />
        </Section>
      ))}
      <Approval companyId={companyId} year={year} plan={plan} isApprover={isApprover} reload={reload} />
    </div>
  );
}

function Writing({ g, sKey, asks, companyId, year, edit, reload }: { g: GmpView; sKey: string; asks: string[]; companyId: string; year: number; edit: boolean; reload: () => void }) {
  const [v, setV] = useState(g.sections?.[sKey] ?? "");
  const { busy, error, saved, run } = useRun();
  return (
    <div className="rounded-lg bg-white p-5">
      <p className="mb-2 text-sm font-semibold text-gray-900">The template asks this section to cover:</p>
      <ul className="mb-3 list-disc space-y-0.5 pl-5 text-sm text-gray-700">{asks.map((a) => <li key={a}>{a}</li>)}</ul>
      <TextAreaField label="Text for this section" name={`gmp-text-${sKey}`} rows={6} optional value={v} disabled={!edit} onChange={(e) => setV(e.target.value)} />
      {error && <div className="mt-3"><Alert>{error}</Alert></div>}
      {saved && <div className="mt-3"><Alert tone="success">{saved}</Alert></div>}
      {edit && <div className="mt-3 max-w-44"><Button variant="secondary" loading={busy} loadingLabel="Saving" onClick={() => void run((t) => gmpApi.saveSection(t, companyId, year, sKey, v), reload)}>Save the text</Button></div>}
    </div>
  );
}

const toDef = (f: GmpItemField): FieldDef => ({ key: f.key, label: f.label, type: f.type === "select" ? "select" : f.type === "textarea" ? "textarea" : f.type === "text" ? "text" : "number", options: f.options ? opts(f.options) : undefined, required: f.required });

/** A list of one kind of entry, with a form to add and to edit. */
function ItemList({ kind, title, hint, fields, items, companyId, year, edit, reload, summary }: { kind: string; title: string; hint?: string; fields: GmpItemField[]; items: GmpItem[]; companyId: string; year: number; edit: boolean; reload: () => void; summary: (i: GmpItem) => string }) {
  const mine = items.filter((i) => i.kind === kind);
  const [open, setOpen] = useState<GmpItem | "new" | null>(null);
  const [v, setV] = useState<Values>({});
  const { busy, error, run } = useRun();
  const defs = useMemo(() => fields.map(toDef), [fields]);
  const begin = (i: GmpItem | "new") => {
    setV(i === "new" ? {} : Object.fromEntries(Object.entries(i.data).map(([k, val]) => [k, String(val)])));
    setOpen(i);
  };
  return (
    <div className="rounded-lg bg-white p-5">
      <h3 className="text-base font-semibold text-gray-900">{title}</h3>
      {hint && <p className="mb-2 text-sm text-gray-700">{hint}</p>}
      {mine.length === 0 && open === null && <p className="text-base text-gray-700">Nothing entered yet.</p>}
      <ul className="divide-y divide-gray-200">
        {mine.map((i) => (
          <li key={i.id} className="flex flex-wrap items-center justify-between gap-3 py-2">
            <p className="min-w-0 break-words text-base text-gray-900">{summary(i)}</p>
            {edit && (
              <span className="flex gap-4">
                <button type="button" onClick={() => begin(i)} className="min-h-11 text-sm underline underline-offset-2">Edit</button>
                <button type="button" disabled={busy} onClick={() => void run((t) => gmpApi.removeItem(t, companyId, year, i.id), reload)} className="min-h-11 text-sm underline underline-offset-2">Remove</button>
              </span>
            )}
          </li>
        ))}
      </ul>
      {open !== null && (
        <div className="mt-3 space-y-3 rounded-lg bg-canvas p-4">
          <FieldGrid fields={defs} values={v} onChange={(k, val) => setV({ ...v, [k]: val })} idPrefix={`gmp-${kind}`} />
          {error && <Alert>{error}</Alert>}
          <div className="flex gap-3">
            <div className="w-36"><Button variant="ghg" loading={busy} loadingLabel="Saving" onClick={() => void run((t) => gmpApi.saveItem(t, companyId, year, kind, v, open === "new" ? undefined : open.id), () => { setOpen(null); reload(); })}>Save</Button></div>
            <div className="w-32"><Button variant="secondary" onClick={() => setOpen(null)}>Cancel</Button></div>
          </div>
        </div>
      )}
      {edit && open === null && <div className="mt-3 max-w-48"><Button variant="secondary" onClick={() => begin("new")}>Add</Button></div>}
    </div>
  );
}

function Table({ head, rows }: { head: string[]; rows: (string | number)[][] }) {
  if (rows.length === 0) return <p className="rounded-lg bg-white p-5 text-base text-gray-700">Nothing to show yet.</p>;
  return (
    <div tabIndex={0} className="overflow-x-auto rounded-lg bg-white focus-visible:outline-2 focus-visible:outline-primary-700">
      <table className="w-full min-w-xl text-left text-base">
        <thead><tr className="border-b border-gray-200 text-sm text-gray-700">{head.map((h) => <th key={h} scope="col" className="px-4 py-2 font-normal">{h}</th>)}</tr></thead>
        <tbody className="divide-y divide-gray-200">{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} className="px-4 py-2 text-gray-900">{c}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

function SectionBody({ g, sKey, asks, companyId, year, edit, reload, d, items }: { g: GmpView; sKey: string; asks: string[]; companyId: string; year: number; edit: boolean; reload: () => void; d: NonNullable<GmpView["derived"]>; items: GmpItem[] }) {
  const common = { items, companyId, year, edit, reload };
  const F = g.itemFields;
  const plan = g.plan!;
  const years = Array.from({ length: plan.horizon_years }, (_, i) => plan.plan_year + i);
  const projects = items.filter((i) => i.kind === "project").sort((a, b) => Number(b.data.abatement_tco2e_yr ?? -1) - Number(a.data.abatement_tco2e_yr ?? -1));
  return (
    <div className="space-y-4">
      {sKey === "inventory_overview" && (
        <>
          <Table head={["Year", "Records", "With a gas missing", "Lowest method", "Scope 1 total (tCO2e)"]} rows={d.inventoryByYear.map((y) => [y.year, y.rows, y.incomplete, y.lowestTier ? `Tier ${y.lowestTier}` : "Not provided", fmt0(y.total)])} />
          <ItemList kind="scope" title="Scope 2 and scope 3 emissions" hint="The inventory holds direct (scope 1) emissions. Enter indirect and material scope 3 figures here, or say in the text that they do not apply." fields={F.scope} summary={(i) => `${i.data.year}, scope ${i.data.scope}: ${fmt0(Number(i.data.tco2e))} tCO2e. ${i.data.note ?? ""}`} {...common} />
          <Table head={["Facility", "Source", "Equipment", "Number", "Method", "Uncertainty"]} rows={d.equipment.map((e) => [e.facility, e.source_category, e.equipment_type, e.quantity ?? "Not provided", e.quantification_method ?? "Not provided", e.uncertainty_pct !== null ? `${e.uncertainty_pct}%` : (e.uncertainty_rating ?? "Not provided")])} />
        </>
      )}
      {sKey === "risk_materiality" && (
        <>
          <Table head={["Rank", "Source", "tCO2e", "Share", "Cumulative", "Priority"]} rows={d.hotspots.map((h, i) => [i + 1, h.source, fmt0(h.total), h.share === null ? "Not provided" : `${h.share}%`, h.cumulative === null ? "Not provided" : `${h.cumulative}%`, h.priority ? "Yes" : "No"])} />
          <ItemList kind="risk" title="Risk assessment of the main sources" hint="Rate each priority source. Probability times impact gives the score." fields={F.risk} summary={(i) => `${i.data.source}: regulatory ${i.data.regulatory_financial ?? "not rated"}, reputational ${i.data.reputational ?? "not rated"}, safety ${i.data.safety_operational ?? "not rated"}${i.data.score !== undefined ? `. Score ${i.data.score}` : ""}`} {...common} />
        </>
      )}
      {sKey === "targets" && <ItemList kind="goal" title="Reduction goals" hint="Include a methane goal and a flare goal. Reduction targets you set on the Targets screen are listed in the PDF." fields={F.goal} summary={(i) => `${i.data.kind}: ${i.data.description}. ${i.data.base_year ? `From ${i.data.base_year} ` : ""}to ${i.data.target_year}${i.data.reduction_pct !== undefined ? `, ${i.data.reduction_pct}% less` : ""}.${i.data.alignment ? ` Aligns with ${i.data.alignment}.` : ""}`} {...common} />}
      {sKey === "abatement" && (
        <>
          <ItemList kind="project" title="Abatement projects" hint="Rank by abatement potential, cost, feasibility and payback." fields={F.project} summary={(i) => `${i.data.name} (${i.data.category}): ${i.data.abatement_tco2e_yr !== undefined ? `${fmt0(Number(i.data.abatement_tco2e_yr))} tCO2e a year` : "potential not given"}${i.data.start_year ? `, ${i.data.start_year} to ${i.data.end_year ?? "?"}` : ""}. ${i.data.status ?? ""}`} {...common} />
          <Table head={["Project", ...years.map(String)]} rows={projects.map((p) => [String(p.data.name), ...years.map((y) => (p.data.start_year !== undefined && p.data.end_year !== undefined && y >= Number(p.data.start_year) && y <= Number(p.data.end_year) ? "X" : ""))])} />
        </>
      )}
      {sKey === "governance" && <ItemList kind="role" title="Roles and accountability" fields={F.role} summary={(i) => `${i.data.role}${i.data.responsible ? `, ${i.data.responsible}` : ""}: ${i.data.accountability}`} {...common} />}
      <Writing g={g} sKey={sKey} asks={asks} companyId={companyId} year={year} edit={edit} reload={reload} />
    </div>
  );
}

function Approval({ companyId, year, plan, isApprover, reload }: { companyId: string; year: number; plan: NonNullable<GmpView["plan"]>; isApprover: boolean; reload: () => void }) {
  const [name, setName] = useState("");
  const [reason, setReason] = useState("");
  const { busy, error, run } = useRun();
  const approved = plan.status === "approved";
  return (
    <Card title="The plan" hint="The platform prepares the plan. A responsible official approves it, and the operator sends it.">
      <div className="mb-4 flex flex-wrap gap-3"><div className="w-64"><FileButton path={`/companies/${companyId}/gmp/${year}/report`} label="Download plan (PDF)" /></div><div className="w-64"><FileButton path={`/companies/${companyId}/gmp/${year}/report-word`} label="Download plan (Word)" /></div></div>
      {error && <div className="mb-3"><Alert>{error}</Alert></div>}
      {approved ? (
        isApprover && (
          <div className="max-w-xl space-y-3">
            <TextAreaField label="Why is the plan being reopened?" name="gmpReopenReason" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} />
            <div className="max-w-48"><Button variant="secondary" loading={busy} loadingLabel="Reopening" disabled={!reason.trim()} onClick={() => void run((t) => gmpApi.reopen(t, companyId, year, reason), reload)}>Reopen the plan</Button></div>
          </div>
        )
      ) : isApprover ? (
        <div className="max-w-xl space-y-3">
          <p className="text-base text-gray-700">Type your full name to approve the plan. This seals it.</p>
          <TextField label="Your full name" name="gmpApproveName" value={name} onChange={(e) => setName(e.target.value)} />
          <div className="max-w-48"><Button variant="dark" loading={busy} loadingLabel="Approving" disabled={name.trim().split(/\s+/).length < 2} onClick={() => void run((t) => gmpApi.approve(t, companyId, year, name), reload)}>Approve the plan</Button></div>
        </div>
      ) : (
        <p className="text-base text-gray-700">A responsible official with the approver role approves the plan.</p>
      )}
    </Card>
  );
}
