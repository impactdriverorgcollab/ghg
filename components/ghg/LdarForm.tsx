"use client";

import { SelectField, TextAreaField, TextField } from "@/components/ui/form";

/** One field of a form, described as data, so the survey, leak and equipment forms share one renderer. */
export interface FieldDef {
  key: string;
  label: string;
  type: "text" | "number" | "date" | "select" | "yesno" | "textarea";
  options?: { value: string; label: string }[];
  hint?: string;
  required?: boolean;
  wide?: boolean;
}
export type Values = Record<string, string>;

export const opts = (list: string[]) => list.map((v) => ({ value: v, label: v }));
export const optsFrom = (map: Record<string, string>) => Object.entries(map).map(([value, label]) => ({ value, label }));
export const YES_NO = [{ value: "Yes", label: "Yes" }, { value: "No", label: "No" }];

/** Boolean-or-null from the server becomes the text a Yes or No box holds. */
export const yn = (v: boolean | null | undefined) => (v === null || v === undefined ? "" : v ? "Yes" : "No");
export const s = (v: string | number | null | undefined) => (v === null || v === undefined ? "" : String(v));

export function FieldGrid({ fields, values, onChange, disabled, idPrefix }: { fields: FieldDef[]; values: Values; onChange: (key: string, value: string) => void; disabled?: boolean; idPrefix: string }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      {fields.map((f) => {
        const name = `${idPrefix}-${f.key}`;
        const value = values[f.key] ?? "";
        const wide = f.wide || f.type === "textarea";
        const optional = !f.required;
        const body =
          f.type === "textarea" ? (
            <TextAreaField label={f.label} name={name} rows={2} optional={optional} hint={f.hint} value={value} disabled={disabled} onChange={(e) => onChange(f.key, e.target.value)} />
          ) : f.type === "select" || f.type === "yesno" ? (
            <SelectField label={f.label} name={name} optional={optional} value={value} disabled={disabled} onChange={(e) => onChange(f.key, e.target.value)}>
              <option value="">{f.required ? "Choose" : "Not entered"}</option>
              {(f.type === "yesno" ? YES_NO : (f.options ?? [])).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </SelectField>
          ) : (
            <TextField label={f.label} name={name} type={f.type === "date" ? "date" : "text"} inputMode={f.type === "number" ? "decimal" : undefined} optional={optional} hint={f.hint} value={value} disabled={disabled} onChange={(e) => onChange(f.key, e.target.value)} />
          );
        return <div key={f.key} className={wide ? "sm:col-span-2" : ""}>{body}</div>;
      })}
    </div>
  );
}
