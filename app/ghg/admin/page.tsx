import type { Metadata } from "next";
import { AdminOverview } from "@/components/ghg/Admin";

export const metadata: Metadata = { title: "Administration" };

export default function Page() {
  return <AdminOverview />;
}
