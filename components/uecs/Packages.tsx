"use client";

import { useState, type FormEvent } from "react";
import { Alert, Button, CheckboxField, SelectField, TextField } from "@/components/ui/form";
import { Card, Loaded, Notice, PageTitle, useLoad } from "./kit";
import { useUecs } from "./UecsContext";
import { UecsFailure } from "@/lib/uecs";

interface PackageRow {
  key: string;
  name: string;
  description: string | null;
  priceAmount: number | null;
  currency: string;
  pricePeriod: "month" | "year";
  limits: Record<string, number>;
  features: Record<string, boolean>;
  offlineDays: number;
  rawOfflineDays: number;
  organisations: number;
}
interface Catalogue { packages: PackageRow[]; featureLabels: Record<string, string>; limitLabels: Record<string, string> }

const money = (amount: number | null, currency: string, period: string) => (amount === null ? "No price set" : `${new Intl.NumberFormat("en-NG", { style: "currency", currency, maximumFractionDigits: 2 }).format(amount)} per ${period}`);

/** Impact Driver staff: the price, limits and contents of each package. Nothing about packages is fixed in the code. */
export function Packages() {
  const { api } = useUecs();
  const [res, reload] = useLoad(() => api.root.get<Catalogue>("/admin/packages"), []);
  return (
    <div>
      <PageTitle title="Packages">
        Set what each package costs, how much of each thing it allows and what it includes. A blank limit means no limit. A limit stops new additions only. Nothing already recorded is hidden or removed when a company is over a limit.
      </PageTitle>
      <Loaded resource={res} reload={reload}>
        {(c) => (
          <div className="space-y-4">
            {c.packages.map((p) => <PackageForm key={`${p.key}-${p.name}-${JSON.stringify(p.limits)}-${p.priceAmount}-${p.rawOfflineDays}-${JSON.stringify(p.features)}`} p={p} labels={c} onSaved={reload} />)}
          </div>
        )}
      </Loaded>
    </div>
  );
}

function PackageForm({ p, labels, onSaved }: { p: PackageRow; labels: Catalogue; onSaved: () => void }) {
  const { api } = useUecs();
  const [name, setName] = useState(p.name);
  const [description, setDescription] = useState(p.description ?? "");
  const [price, setPrice] = useState(p.priceAmount === null ? "" : String(p.priceAmount));
  const [currency, setCurrency] = useState(p.currency);
  const [period, setPeriod] = useState<string>(p.pricePeriod);
  const [limits, setLimits] = useState<Record<string, string>>(Object.fromEntries(Object.keys(labels.limitLabels).map((k) => [k, p.limits[k] === undefined ? "" : String(p.limits[k])])));
  const [features, setFeatures] = useState<Record<string, boolean>>(p.features);
  const [offlineDays, setOfflineDays] = useState(String(p.rawOfflineDays));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  async function save(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    setDone(false);
    try {
      await api.root.put(`/admin/packages/${p.key}`, { name, description, priceAmount: price === "" ? null : Number(price), currency, pricePeriod: period, limits: Object.fromEntries(Object.entries(limits).map(([k, v]) => [k, v === "" ? null : Number(v)])), features, offlineDays: Number(offlineDays || 0) });
      setDone(true);
      onSaved();
    } catch (err) {
      setError(err instanceof UecsFailure ? err.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Card title={`${p.name}`} hint={`${p.organisations} ${p.organisations === 1 ? "company is" : "companies are"} on this package. ${money(p.priceAmount, p.currency, p.pricePeriod)}.`}>
      <form onSubmit={save} noValidate className="space-y-5">
        {error && <Alert>{error}</Alert>}
        {done && <Alert tone="success">Saved. It applies to every company on this package straight away.</Alert>}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <TextField label="Name" name={`${p.key}-name`} value={name} onChange={(e) => setName(e.target.value)} />
          <TextField label="What it is for" name={`${p.key}-desc`} optional value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>
        <fieldset className="space-y-3">
          <legend className="text-base font-semibold text-gray-900">Price</legend>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <TextField label="Amount" name={`${p.key}-price`} inputMode="decimal" optional value={price} onChange={(e) => setPrice(e.target.value)} />
            <TextField label="Currency" name={`${p.key}-cur`} value={currency} onChange={(e) => setCurrency(e.target.value.toUpperCase())} />
            <SelectField label="Charged" name={`${p.key}-period`} value={period} onChange={(e) => setPeriod(e.target.value)}>
              <option value="month">Per month</option>
              <option value="year">Per year</option>
            </SelectField>
          </div>
        </fieldset>
        <fieldset className="space-y-3">
          <legend className="text-base font-semibold text-gray-900">Limits</legend>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {Object.entries(labels.limitLabels).map(([k, label]) => (
              <TextField key={k} label={label} name={`${p.key}-${k}`} inputMode="numeric" optional hint="Blank means no limit" value={limits[k] ?? ""} onChange={(e) => setLimits((l) => ({ ...l, [k]: e.target.value }))} />
            ))}
          </div>
        </fieldset>
        <fieldset className="space-y-1">
          <legend className="text-base font-semibold text-gray-900">What it includes</legend>
          {Object.entries(labels.featureLabels).map(([k, label]) => (
            <CheckboxField key={k} label={label} checked={features[k] !== false && features[k] !== undefined ? features[k]! : false} onChange={(v) => setFeatures((f) => ({ ...f, [k]: v }))} />
          ))}
        </fieldset>
        {features.offlineRecords && (
          <div className="max-w-sm space-y-2">
            <TextField label="Days a device may keep a copy" name={`${p.key}-offline`} inputMode="numeric" hint="From 1 to 90. A copy of obligations, the calendar, permits and the management dashboard is kept in the browser, is removed on sign-out, and cannot be changed offline. It is not encrypted beyond the device itself." value={offlineDays} onChange={(e) => setOfflineDays(e.target.value)} />
          </div>
        )}
        <div className="max-w-48"><Button type="submit" loading={busy} loadingLabel="Saving">Save {p.name}</Button></div>
      </form>
    </Card>
  );
}

interface MyPackage { name: string; description: string | null; priceAmount: number | null; currency: string; pricePeriod: string; limits: Record<string, number>; features: Record<string, boolean>; offlineDays: number; usage: Record<string, number>; featureLabels: Record<string, string>; limitLabels: Record<string, string> }

/** For a company: the package it is on, what it includes and how much of each limit it has used. */
export function PackageCard() {
  const { api } = useUecs();
  const [res, reload] = useLoad(() => api.get<MyPackage>("/package"), []);
  return (
    <Card title="Your package">
      <Loaded resource={res} reload={reload}>
        {(p) => (
          <div className="space-y-4 text-base text-gray-900">
            <p><span className="font-semibold">{p.name}</span>. {money(p.priceAmount, p.currency, p.pricePeriod)}.</p>
            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {Object.entries(p.limitLabels).map(([k, label]) => {
                const used = k === "users" ? (p.usage.users ?? 0) + (p.usage.invited ?? 0) : (p.usage[k] ?? 0);
                const max = p.limits[k];
                return (
                  <div key={k}>
                    <dt className="text-sm text-gray-700">{label}{k === "users" ? " (including people invited)" : ""}</dt>
                    <dd className="tabular-nums">{used} of {max === undefined ? "no limit" : max}{max !== undefined && used >= max ? ". The limit is reached." : ""}</dd>
                  </div>
                );
              })}
            </dl>
            <div>
              <p className="text-sm text-gray-700">Included</p>
              <ul className="list-disc pl-5">
                {Object.entries(p.featureLabels).filter(([k]) => p.features[k]).map(([k, label]) => <li key={k}>{label}{k === "offlineRecords" && p.offlineDays > 0 ? `, copies kept for up to ${p.offlineDays} days` : ""}</li>)}
              </ul>
            </div>
            {Object.entries(p.featureLabels).some(([k]) => !p.features[k]) && <Notice>Not included: {Object.entries(p.featureLabels).filter(([k]) => !p.features[k]).map(([, label]) => label.toLowerCase()).join(", ")}. Ask Impact Driver to change your package to add them.</Notice>}
          </div>
        )}
      </Loaded>
    </Card>
  );
}
