"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Alert, Button } from "@/components/ui/form";
import { billingApi, money, PLAN_LABELS, type OrderRow } from "@/lib/ghg";
import { getToken } from "@/lib/session";
import { CompanyGate } from "./CompanyGate";
import { Card, PageTitle } from "./ui";

/** Where the payment page sends a person back to. It asks the server to confirm the payment with the provider; nothing is taken from the address. */
export function BillingReturn() {
  return <CompanyGate>{(companyId) => <Inner companyId={companyId} />}</CompanyGate>;
}

function Inner({ companyId }: { companyId: string }) {
  const [order, setOrder] = useState<OrderRow | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);
  const [noRef, setNoRef] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const token = getToken();
    const reference = new URLSearchParams(window.location.search).get("reference") ?? new URLSearchParams(window.location.search).get("trxref");
    let off = false;
    const missing = !token || !reference;
    Promise.resolve().then(() => {
      if (off) return;
      setNoRef(missing);
      setBusy(!missing);
      setError("");
    });
    if (missing) return () => { off = true; };
    billingApi.verify(token as string, companyId, reference as string).then((o) => { if (!off) setOrder(o); }).catch((e) => { if (!off) setError(e instanceof Error ? e.message : "Something went wrong. Try again."); }).finally(() => { if (!off) setBusy(false); });
    return () => { off = true; };
  }, [companyId, attempt]);
  return (
    <div>
      <PageTitle title="Payment">Checking your payment with the payment provider.</PageTitle>
      <Card>
        {busy && <p role="status" className="text-base text-gray-700">Checking your payment...</p>}
        {noRef && <Alert>There is no payment reference in this address. Open your plan page to see your orders.</Alert>}
        {error && <Alert>{error}</Alert>}
        {order?.status === "paid" && (
          <div className="space-y-3">
            <Alert tone="success">Payment confirmed. Your {PLAN_LABELS[order.plan]} plan has started. {money(order.amount, order.currency)}, reference {order.reference}.</Alert>
            <Link href="/ghg/setup" className="inline-flex min-h-11 items-center text-base underline underline-offset-2">Back to your plan</Link>
          </div>
        )}
        {order && order.status !== "paid" && (
          <div className="space-y-3">
            <p className="text-base text-gray-900">The payment provider has not confirmed this payment yet. If you have paid, wait a moment and check again. Your reference is {order.reference}.</p>
            <div className="max-w-48"><Button variant="secondary" onClick={() => setAttempt((n) => n + 1)}>Check again</Button></div>
          </div>
        )}
      </Card>
    </div>
  );
}
