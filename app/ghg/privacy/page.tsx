import type { Metadata } from "next";
import { Privacy } from "@/components/ghg/Legal";

export const metadata: Metadata = { title: "Privacy notice" };

export default function Page() {
  return <Privacy />;
}
