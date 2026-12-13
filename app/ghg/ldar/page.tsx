import type { Metadata } from "next";
import { Ldar } from "@/components/ghg/LdarOverview";

export const metadata: Metadata = { title: "Leak detection and repair" };

export default function Page() {
  return <Ldar />;
}
