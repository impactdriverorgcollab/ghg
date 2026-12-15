import type { Metadata } from "next";
import { AdminPortfolio } from "@/components/ghg/AdminPortfolio";

export const metadata: Metadata = { title: "All companies" };

export default function Page() {
  return <AdminPortfolio />;
}
