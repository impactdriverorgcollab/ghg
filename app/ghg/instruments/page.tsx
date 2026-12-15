import type { Metadata } from "next";
import { Instruments } from "@/components/ghg/Instruments";

export const metadata: Metadata = { title: "Instrument data" };

export default function Page() {
  return <Instruments />;
}
