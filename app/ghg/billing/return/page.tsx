import type { Metadata } from "next";
import { BillingReturn } from "@/components/ghg/BillingReturn";

export const metadata: Metadata = { title: "Payment" };

export default function Page() {
  return <BillingReturn />;
}
