import type { Metadata } from "next";
import { Targets } from "@/components/ghg/Targets";

export const metadata: Metadata = { title: "Targets" };

export default function Page() {
  return <Targets />;
}
