import type { Metadata } from "next";
import { Gmp } from "@/components/ghg/Gmp";

export const metadata: Metadata = { title: "Emissions management plan" };

export default function Page() {
  return <Gmp />;
}
