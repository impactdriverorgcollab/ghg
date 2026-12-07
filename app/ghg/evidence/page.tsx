import type { Metadata } from "next";
import { Evidence } from "@/components/ghg/Evidence";

export const metadata: Metadata = { title: "Evidence" };

export default function Page() {
  return <Evidence />;
}
