"use client";

import { useId, useState } from "react";
import { Alert, Button } from "@/components/ui/form";
import { MONTHS, productionImportApi, type ProductionImportReport } from "@/lib/ghg";
import { getToken } from "@/lib/session";
import { Card, FileButton } from "./ui";

/** Production for many facilities and months at once. Check first, then save. Nothing is saved if any row has a problem. */
export function ProductionImport({ companyId, year, onSaved }: { companyId: string; year: number; onSaved: () => void }) {
  const fileId = useId();
  const [file, setFile] = useState<File | null>(null);
  const [fileKey, setFileKey] = useState(0);
  const [report, setReport] = useState<ProductionImportReport | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function run(commit: boolean) {
    const token = getToken();
    if (!token || !file || busy) return;
    setBusy(true);
    setError("");
    try {
      const r = await productionImportApi.upload(token, companyId, file, commit);
      setReport(r);
      if (commit) {
        setFile(null);
        setFileKey((k) => k + 1);
        onSaved();
      }
    } catch (e) {
      setReport(null);
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }
  const problems = report?.rows.filter((r) => r.action === "error") ?? [];
  return (
    <Card title="Upload production for many facilities at once" hint="A CSV or Excel file with the columns Facility, Year, Month, Production (boe) and, if you like, Note. The template below already lists your facilities and every month of the year, so you only fill in the production column. A month that already has a figure is replaced.">
      <div className="max-w-3xl space-y-4">
        <div className="w-full sm:w-72"><FileButton path={`/companies/${companyId}/production-template?year=${year}`} label={`Download the ${year} template`} /></div>
        <div>
          <label htmlFor={fileId} className="mb-1 block text-base font-semibold text-gray-900">File</label>
          <input key={fileKey} id={fileId} type="file" accept=".csv,.xlsx,.txt" onChange={(e) => { setFile(e.target.files?.[0] ?? null); setReport(null); setError(""); }} className="block min-h-11 w-full rounded-lg border border-gray-500 bg-white px-3 py-2 text-base text-gray-900 file:mr-4 file:rounded-lg file:border-0 file:bg-gray-100 file:px-4 file:py-2 file:text-base file:font-semibold file:text-gray-900" />
        </div>
        <div className="flex flex-wrap gap-3">
          <div className="w-44"><Button variant="secondary" loading={busy} loadingLabel="Checking" disabled={!file} onClick={() => void run(false)}>Check the file</Button></div>
          <div className="w-44"><Button variant="ghg" disabled={!file || busy || !report || report.errors > 0} onClick={() => void run(true)}>Save</Button></div>
        </div>
        {error && <Alert>{error}</Alert>}
        {report?.saved && <Alert tone="success">Saved. {report.created} added, {report.updated} replaced.</Alert>}
        {report && !report.saved && (
          <div className="space-y-2">
            <p className="text-base text-gray-900">{report.rows.length} rows read: {report.created} to add, {report.updated} to replace, {report.errors} with a problem.</p>
            {problems.length > 0 && (
              <ul className="list-disc space-y-0.5 pl-5 text-sm text-gray-800">
                {problems.slice(0, 50).map((r) => <li key={r.row}>Row {r.row}: {r.message}</li>)}
              </ul>
            )}
            {problems.length === 0 && report.rows.some((r) => r.action === "update") && (
              <p className="text-sm text-gray-700">
                Will replace: {report.rows.filter((r) => r.action === "update").slice(0, 8).map((r) => `${r.facility}, ${r.month ? MONTHS[r.month - 1] : ""} ${r.year}`).join("; ")}
                {report.updated > 8 ? " and more." : "."}
              </p>
            )}
          </div>
        )}
      </div>
    </Card>
  );
}
