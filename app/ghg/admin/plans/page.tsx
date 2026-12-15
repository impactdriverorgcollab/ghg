import type { Metadata } from "next";
import { AdminPlans } from "@/components/ghg/AdminPlans";

export const metadata: Metadata = { title: "Plans and pricing" };

export default function Page() {
  return <AdminPlans />;
}
