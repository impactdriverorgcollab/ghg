/** A CSV file made in the browser from rows already on screen, and saved. Cells are quoted, so commas and quotes in names are safe. */
export function downloadCsv(fileName: string, head: string[], rows: (string | number | null | undefined)[][]) {
  const cell = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const text = [head, ...rows].map((r) => r.map(cell).join(",")).join("\n") + "\n";
  const blob = new Blob(["﻿" + text], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(a.href);
}
