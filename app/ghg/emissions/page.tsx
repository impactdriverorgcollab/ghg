import type { Metadata } from "next";
import { Emissions } from "@/components/ghg/Emissions";

export const metadata: Metadata = { title: "Monthly emissions" };

export default function Page() {
  return <Emissions />;
}
