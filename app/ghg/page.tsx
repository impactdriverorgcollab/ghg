import type { Metadata } from "next";
import { Dashboard } from "@/components/ghg/Dashboard";

export const metadata: Metadata = { title: "Dashboard" };

export default function Page() {
  return <Dashboard />;
}
