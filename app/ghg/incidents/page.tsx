import type { Metadata } from "next";
import { Incidents } from "@/components/ghg/Incidents";

export const metadata: Metadata = { title: "Incidents and measures" };

export default function Page() {
  return <Incidents />;
}
