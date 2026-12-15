"use client";

import { useCallback, useState } from "react";
import { Loaded, useResource } from "@/components/dashboard/resource";
import { Alert, Button, TextAreaField, TextField } from "@/components/ui/form";
import { billingApi, CURRENCY_LABELS, money, PLAN_LABELS, type BillingInfo, type Currency, type FeatureDef, type OrderRow, type PlanCatalogueRow } from "@/lib/ghg";
import { getToken } from "@/lib/session";
import { useGhg } from "./GhgContext";
import { Card, PageTitle } from "./ui";

const CURRENCIES: Currency[] = ["NGN", "USD"];

/** The administrator sets what each plan costs, what it allows and what it includes. Companies see this, and subscribe from it. */
export function AdminPlans() {
  const { state } = useGhg();
  if (state.kind !== "ready") return null;
  if (!state.access.isAdmin) {
    return (
      <section className="max-w-xl space-y-3">
        <h1 className="text-2xl font-semibold tracking-tight text-gray-900">This part is for the administrator</h1>
        <p className="text-base text-gray-700">Only the GHG administrator can set plans and prices.</p>
      </section>
    );
  }
  return <Inner />;
}

function Inner() {
  const load = useCallback((t: string) => billingApi.plans(t), []);
  const [res, reload] = useResource(load);
  const [kept, setKept] = useState<Awaited<ReturnType<typeof billingApi.plans>> | null>(null);
  if (res.kind === "ok" && kept !== res.data) setKept(res.data);
  const data = res.kind === "ok" ? res.data : kept;
  const show = (d: NonNullable<typeof kept>) => (
    <>
      {d.plans.map((p) => <PlanEditor key={p.key} plan={p} features={d.features} onSaved={reload} />)}
      <BillingCard billing={d.billing} onSaved={reload} />
      <PendingOrders onDone={reload} />
    </>
  );
  return (
    <div>
      <PageTitle eyebrow="Administration" title="Plans and pricing">
        Set what each plan costs, how much it allows and what it includes. Companies see exactly this on their plan screen and can subscribe themselves. No price is built in: a plan with no price cannot be bought until you set one.
      </PageTitle>
      {data && res.kind !== "error" ? show(data) : <Loaded resource={res} reload={reload}>{show}</Loaded>}
    </div>
  );
}

function PlanEditor({ plan, features, onSaved }: { plan: PlanCatalogueRow; features: FeatureDef[]; onSaved: () => void }) {
  const unit = plan.unitLabel === "client company" ? "client company" : "asset";
  const [tagline, setTagline] = useState(plan.tagline);
  const [points, setPoints] = useState(plan.points.join("\n"));
  const [maxFacilities, setMaxFacilities] = useState(plan.maxFacilities === null ? "" : String(plan.maxFacilities));
  const [maxUsers, setMaxUsers] = useState(plan.maxUsers === null ? "" : String(plan.maxUsers));
  const [feat, setFeat] = useState<string[]>(plan.features);
  const [buyable, setBuyable] = useState(plan.purchasable);
  const [prices, setPrices] = useState<Record<Currency, { base: string; perUnit: string }>>({
    NGN: { base: plan.prices.NGN?.base?.toString() ?? "", perUnit: plan.prices.NGN?.perUnit?.toString() ?? "" },
    USD: { base: plan.prices.USD?.base?.toString() ?? "", perUnit: plan.prices.USD?.perUnit?.toString() ?? "" },
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const free = plan.key === "explore";
  async function save() {
    const token = getToken();
    if (!token || busy) return;
    setBusy(true);
    setError("");
    setDone("");
    try {
      await billingApi.savePlan(token, plan.key, { tagline, points: points.split("\n"), maxFacilities, maxUsers, features: feat, purchasable: buyable, prices });
      setDone("Saved. Companies see this now.");
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }
  const toggle = (k: string) => setFeat((f) => (f.includes(k) ? f.filter((x) => x !== k) : [...f, k]));
  return (
    <Card title={`${PLAN_LABELS[plan.key]} plan`} hint={free ? "The free plan. It cannot be bought, so it has no price." : `Priced as a yearly base fee plus a price for each ${unit}. Leave a currency empty and the plan is not sold in it.`}>
      <div className="space-y-5">
        <div className="grid max-w-3xl grid-cols-1 gap-4">
          <TextField label="One line under the plan name" name={`tag-${plan.key}`} value={tagline} onChange={(e) => setTagline(e.target.value)} />
          <TextAreaField label="What is included, one point per line" name={`pts-${plan.key}`} rows={6} value={points} onChange={(e) => setPoints(e.target.value)} />
        </div>
        {!free && (
          <div className="grid max-w-3xl grid-cols-1 gap-4 sm:grid-cols-2">
            {CURRENCIES.map((c) => (
              <fieldset key={c} className="space-y-3 rounded-lg bg-canvas p-4">
                <legend className="px-1 text-base font-semibold text-gray-900">{CURRENCY_LABELS[c]}</legend>
                <TextField label="Yearly base fee" name={`base-${plan.key}-${c}`} optional inputMode="decimal" value={prices[c].base} onChange={(e) => setPrices({ ...prices, [c]: { ...prices[c], base: e.target.value } })} hint="Charged once a year whatever the number of units. Leave empty for none." />
                <TextField label={`Price per ${unit}, per year`} name={`unit-${plan.key}-${c}`} optional inputMode="decimal" value={prices[c].perUnit} onChange={(e) => setPrices({ ...prices, [c]: { ...prices[c], perUnit: e.target.value } })} />
              </fieldset>
            ))}
          </div>
        )}
        <div className="grid max-w-3xl grid-cols-1 gap-4 sm:grid-cols-2">
          <TextField label="Most facilities (assets)" name={`mf-${plan.key}`} optional inputMode="numeric" value={maxFacilities} onChange={(e) => setMaxFacilities(e.target.value)} hint={plan.key === "operator" ? "Used until the company has a subscription. After that its subscribed assets are the limit. Empty means no limit." : "Empty means no limit."} />
          <TextField label="Most users" name={`mu-${plan.key}`} optional inputMode="numeric" value={maxUsers} onChange={(e) => setMaxUsers(e.target.value)} hint="Empty means unlimited users." />
        </div>
        <fieldset>
          <legend className="mb-1 text-base font-semibold text-gray-900">What this plan includes</legend>
          <ul className="grid grid-cols-1 gap-x-6 sm:grid-cols-2">
            {features.map((f) => (
              <li key={f.key}>
                <label className="flex min-h-11 cursor-pointer items-center gap-3 text-base text-gray-900">
                  <input type="checkbox" className="size-5" checked={feat.includes(f.key)} onChange={() => toggle(f.key)} />
                  {f.label}
                </label>
              </li>
            ))}
          </ul>
        </fieldset>
        {!free && (
          <label className="flex min-h-11 cursor-pointer items-center gap-3 text-base text-gray-900">
            <input type="checkbox" className="size-5" checked={buyable} onChange={(e) => setBuyable(e.target.checked)} />
            Companies can subscribe to this plan themselves
          </label>
        )}
        {error && <Alert>{error}</Alert>}
        {done && <Alert tone="success">{done}</Alert>}
        <div className="max-w-48"><Button variant="ghg" loading={busy} loadingLabel="Saving" onClick={() => void save()}>Save {PLAN_LABELS[plan.key]}</Button></div>
      </div>
    </Card>
  );
}

function BillingCard({ billing, onSaved }: { billing: BillingInfo; onSaved: () => void }) {
  const [text, setText] = useState(billing.paymentInstructions);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  async function save() {
    const token = getToken();
    if (!token || busy) return;
    setBusy(true);
    setError("");
    setDone("");
    try {
      await billingApi.saveBilling(token, text);
      setDone("Saved.");
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Card title="How companies pay" hint={billing.provider === "paystack" ? "Card payment through Paystack is on. Companies are sent to the payment page and their subscription starts as soon as Paystack confirms the payment." : "Card payment is not set up, so companies pay by bank transfer. They are shown the text below with their order reference, and you confirm each payment when it arrives."}>
      <div className="max-w-3xl space-y-4">
        <TextAreaField label="Payment instructions shown to companies" name="payInstructions" rows={5} value={text} onChange={(e) => setText(e.target.value)} hint="For example the bank name, account name and number, and who to send the proof of payment to." />
        {error && <Alert>{error}</Alert>}
        {done && <Alert tone="success">{done}</Alert>}
        <div className="max-w-48"><Button variant="ghg" loading={busy} loadingLabel="Saving" onClick={() => void save()}>Save instructions</Button></div>
        {billing.provider === "manual" && <p className="text-sm text-gray-700">To turn on card payment, the server needs a Paystack account: set GHG_PAYMENT_PROVIDER to paystack, and PAYSTACK_SECRET_KEY and GHG_APP_URL, then point Paystack&apos;s webhook to /api/v1/ghg/billing/paystack-webhook.</p>}
      </div>
    </Card>
  );
}

function PendingOrders({ onDone }: { onDone: () => void }) {
  const load = useCallback((t: string) => billingApi.pending(t), []);
  const [res, reload] = useResource(load);
  const [kept, setKept] = useState<OrderRow[] | null>(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  if (res.kind === "ok" && kept !== res.data) setKept(res.data);
  async function confirm(o: OrderRow) {
    const token = getToken();
    if (!token || busy) return;
    setBusy(o.id);
    setError("");
    setDone("");
    try {
      await billingApi.confirm(token, o.id);
      setDone(`${o.companyName}: payment confirmed. Their ${PLAN_LABELS[o.plan]} subscription has started.`);
      reload();
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
    } finally {
      setBusy("");
    }
  }
  const list = kept;
  return (
    <Card title="Payments waiting for you to confirm" hint="Orders paid by bank transfer. Confirm only once the money has arrived. Confirming starts the subscription.">
      {error && <div className="mb-3"><Alert>{error}</Alert></div>}
      {done && <div className="mb-3"><Alert tone="success">{done}</Alert></div>}
      {!list ? (
        <Loaded resource={res} reload={reload}>{() => null}</Loaded>
      ) : list.length === 0 ? (
        <p className="text-base text-gray-700">Nothing is waiting.</p>
      ) : (
        <ul className="divide-y divide-gray-200">
          {list.map((o) => (
            <li key={o.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
              <div className="min-w-0">
                <p className="break-words text-base font-semibold text-gray-900">{o.companyName}</p>
                <p className="text-sm text-gray-700">{PLAN_LABELS[o.plan]}, {o.units} {o.units === 1 ? "unit" : "units"}, {money(o.amount, o.currency)}. Reference {o.reference}, ordered {new Date(o.createdAt).toLocaleDateString("en-GB")}.</p>
              </div>
              <div className="w-56"><Button variant="secondary" loading={busy === o.id} loadingLabel="Confirming" onClick={() => void confirm(o)}>Payment received</Button></div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
