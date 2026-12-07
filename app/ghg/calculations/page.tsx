import type { Metadata } from "next";
import { Calculations } from "@/components/ghg/Calculations";

export const metadata: Metadata = { title: "Calculation basis" };

export default function Page() {
  return <Calculations />;
}
