"use client";

import { useState } from "react";
import { TextField } from "@/components/ui/form";
import { Card, FileButton } from "./ui";

/** Your own data, all of it, and the record of who did what. For the person who set the company up and for approvers. */
export function DataExportCard({ companyId }: { companyId: string }) {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const q = [from && `from=${from}`, to && `to=${to}`].filter(Boolean).join("&");
  return (
    <Card title="Your data" hint="Take a copy of everything this company has entered, or the record of who did what and when. Only the person who set the company up, an approver or the administrator can do this.">
      <div className="max-w-3xl space-y-5">
        <div>
          <p className="mb-2 text-base text-gray-900">All the company&apos;s data as CSV files in one zip. Evidence files and sealed copies are in each quarter&apos;s submission package on the Filing page.</p>
          <div className="w-full sm:w-72"><FileButton path={`/companies/${companyId}/data-export`} label="Download all data (zip)" /></div>
        </div>
        <div>
          <p className="mb-2 text-base text-gray-900">The audit trail as a CSV. Leave the dates empty for everything.</p>
          <div className="mb-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <TextField label="From" name="auditFrom" type="date" optional value={from} onChange={(e) => setFrom(e.target.value)} />
            <TextField label="To" name="auditTo" type="date" optional value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
          <div className="w-full sm:w-72"><FileButton path={`/companies/${companyId}/audit-export${q ? `?${q}` : ""}`} label="Download audit trail (CSV)" /></div>
        </div>
      </div>
    </Card>
  );
}
