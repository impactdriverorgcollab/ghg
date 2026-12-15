"use client";

import { useCallback, useState } from "react";
import { Loaded, useResource } from "@/components/dashboard/resource";
import { Alert, Button, SelectField, TextField } from "@/components/ui/form";
import { billingApi, CURRENCY_LABELS, money, PLAN_LABELS, type Currency, type OrderRow, type PlanCatalogueRow, type PlanKey } from "@/lib/ghg";
import { getToken, getUser } from "@/lib/session";
import { useGhg } from "./GhgContext";
import { Card } from "./ui";

const CURRENCIES: Currency[] = ["NGN", "USD"];
const unitWord = (p: PlanCatalogueRow, n = 1) => (p.unitLabel === "client company" ? (n === 1 ? "client company" : "client companies") : n === 1 ? "asset" : "assets");

/** The price in words, from what the administrator set. Never a built-in figure. */
export function priceLines(p: PlanCatalogueRow): string[] {
  if (p.key === "explore") return ["Free"];
  const lines = CURRENCIES.flatMap((c) => {
    const s = p.prices[c];
    if (!s) return [];
    const parts: string[] = [];
    if (s.base) parts.push(`${money(s.base, c)} a year`);
    if (s.perUnit) parts.push(`${money(s.perUnit, c)} per ${unitWord(p)} a year`);
    return parts.length ? [parts.join(" plus ")] : [];
  });
  return lines.length ? lines : ["Price not set yet"];
}

/** Plan cards from the catalogue, and subscribing. Whoever set the company up, or an approver, pays and the plan starts. */
export function PlanCards({ companyId, currentPlan, isOwner, onChanged }: { companyId: string; currentPlan: PlanKey; isOwner: boolean; onChanged: () => void }) {
  const { state } = useGhg();
  const load = useCallback(async (t: string) => {
    const [plans, orders] = await Promise.all([billingApi.plans(t), billingApi.orders(t, companyId)]);
    return { plans, orders };
  }, [companyId]);
  const [res, reload] = useResource(load);
  type Data = { plans: Awaited<ReturnType<typeof billingApi.plans>>; orders: OrderRow[] };
  const [kept, setKept] = useState<Data | null>(null);
  if (res.kind === "ok" && kept !== res.data) setKept(res.data);
  const data = res.kind === "ok" ? res.data : kept;
  const may = isOwner || (state.kind === "ready" && (state.access.isAdmin || state.access.roles.some((r) => r.companyId === companyId && r.role === "approver")));
  const show = (d: Data) => {
    const pending = d.orders.find((o) => o.status === "pending");
    return (
      <>
        {pending && <PendingOrder order={pending} companyId={companyId} billing={d.plans.billing} reload={() => { reload(); onChanged(); }} />}
        {!may && <p className="mb-3 text-base text-gray-700">Only the person who set the company up, or an approver, can subscribe.</p>}
        <div className="mb-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
          {d.plans.plans.map((p) => <PlanCard key={p.key} p={p} current={p.key === currentPlan} may={may} companyId={companyId} reload={() => { reload(); onChanged(); }} />)}
        </div>
        {d.orders.length > 0 && (
          <Card title="Your orders">
            <ul className="divide-y divide-gray-200">
              {d.orders.map((o) => (
                <li key={o.id} className="py-2 first:pt-0 last:pb-0 text-base text-gray-900">
                  {PLAN_LABELS[o.plan]}, {o.units} {o.units === 1 ? "unit" : "units"}, {money(o.amount, o.currency)}.{" "}
                  <span className="text-gray-700">{o.status === "paid" ? `Paid ${o.paidAt ? new Date(o.paidAt).toLocaleDateString("en-GB") : ""}.` : o.status === "pending" ? "Waiting for payment." : "Cancelled."} Reference {o.reference}.</span>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </>
    );
  };
  return data && res.kind !== "error" ? show(data) : <Loaded resource={res} reload={reload}>{show}</Loaded>;
}

function PlanCard({ p, current, may, companyId, reload }: { p: PlanCatalogueRow; current: boolean; may: boolean; companyId: string; reload: () => void }) {
  const offered = CURRENCIES.filter((c) => p.prices[c]);
  const canBuy = p.purchasable && offered.length > 0;
  const [open, setOpen] = useState(false);
  const [units, setUnits] = useState("1");
  const [currency, setCurrency] = useState<Currency>(offered[0] ?? "NGN");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = p.prices[currency];
  const n = Number(units);
  const total = set && Number.isInteger(n) && n >= 1 ? (set.base ?? 0) + (set.perUnit ?? 0) * (p.unitLabel ? n : 1) : null;
  async function go() {
    const token = getToken();
    if (!token || busy) return;
    setBusy(true);
    setError("");
    try {
      const o = await billingApi.order(token, companyId, { plan: p.key, units: p.unitLabel ? n : undefined, currency, email: getUser()?.email });
      if (o.authorizationUrl) {
        window.location.assign(o.authorizationUrl);
        return;
      }
      setOpen(false);
      reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section aria-label={p.label} className={`rounded-lg bg-white p-5 ${current ? "outline-2 outline-primary-700" : ""}`}>
      <h2 className="text-lg font-semibold text-gray-900">{p.label}{current ? " (your plan)" : ""}</h2>
      <p className="text-base text-gray-700">{p.tagline}</p>
      {priceLines(p).map((l) => <p key={l} className="mt-2 text-xl font-semibold text-gray-900">{l}</p>)}
      <ul className="mt-3 list-disc space-y-1 pl-5 text-base text-gray-900">{p.points.map((x) => <li key={x}>{x}</li>)}</ul>
      {p.key !== "explore" && !canBuy && <p className="mt-3 text-sm text-gray-700">{p.purchasable ? "The price for this plan has not been set yet, so it cannot be bought yet." : "This plan is not on sale at the moment."}</p>}
      {canBuy && may && !open && (
        <div className="mt-4 max-w-56"><Button variant={current ? "secondary" : "ghg"} onClick={() => setOpen(true)}>{current ? `Renew ${p.label}` : `Subscribe to ${p.label}`}</Button></div>
      )}
      {canBuy && may && open && (
        <div className="mt-4 space-y-3 rounded-lg bg-canvas p-4">
          {p.unitLabel && <TextField label={p.unitLabel === "asset" ? "How many assets (facilities)" : "How many client companies"} name={`units-${p.key}`} inputMode="numeric" value={units} onChange={(e) => setUnits(e.target.value)} />}
          {offered.length > 1 && (
            <SelectField label="Pay in" name={`cur-${p.key}`} value={currency} onChange={(e) => setCurrency(e.target.value as Currency)}>
              {offered.map((c) => <option key={c} value={c}>{CURRENCY_LABELS[c]}</option>)}
            </SelectField>
          )}
          <p className="text-base text-gray-900">{total === null ? "Enter a whole number of 1 or more." : <>Total for one year: <strong>{money(total, currency)}</strong></>}</p>
          {error && <Alert>{error}</Alert>}
          <div className="flex flex-wrap gap-3">
            <div className="w-48"><Button variant="ghg" loading={busy} loadingLabel="Starting" disabled={total === null} onClick={() => void go()}>Continue to payment</Button></div>
            <div className="w-32"><Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button></div>
          </div>
        </div>
      )}
    </section>
  );
}

function PendingOrder({ order, companyId, billing, reload }: { order: OrderRow; companyId: string; billing: { paymentInstructions: string; provider: string }; reload: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function act(fn: (t: string) => Promise<unknown>) {
    const token = getToken();
    if (!token || busy) return;
    setBusy(true);
    setError("");
    try {
      await fn(token);
      reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Card title="Your order is waiting for payment">
      <p className="text-base text-gray-900">{PLAN_LABELS[order.plan]}, {order.units} {order.units === 1 ? "unit" : "units"}, for one year: <strong>{money(order.amount, order.currency)}</strong>.</p>
      <p className="mt-1 text-base text-gray-900">Reference <strong>{order.reference}</strong></p>
      {order.method === "paystack" && order.authorizationUrl ? (
        <div className="mt-3 flex flex-wrap gap-3">
          <a href={order.authorizationUrl} className="inline-flex min-h-11 items-center rounded-lg bg-primary-700 px-5 text-base font-semibold text-white">Pay now</a>
          <div className="w-44"><Button variant="secondary" loading={busy} loadingLabel="Checking" onClick={() => void act((t) => billingApi.verify(t, companyId, order.id))}>I have paid</Button></div>
        </div>
      ) : (
        <>
          <p className="mt-3 text-base text-gray-900">Pay by bank transfer and quote the reference. Your subscription starts when the payment is confirmed.</p>
          {billing.paymentInstructions ? <p className="mt-2 whitespace-pre-line rounded-lg bg-canvas p-4 text-base text-gray-900">{billing.paymentInstructions}</p> : <p className="mt-2 text-sm text-gray-700">The administrator has not entered payment details yet.</p>}
        </>
      )}
      {error && <div className="mt-3"><Alert>{error}</Alert></div>}
      <div className="mt-3 w-44"><Button variant="secondary" disabled={busy} onClick={() => void act((t) => billingApi.cancel(t, companyId, order.id))}>Cancel this order</Button></div>
    </Card>
  );
}
