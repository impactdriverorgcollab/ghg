import type { Metadata } from "next";
import { Import } from "@/components/ghg/Import";

export const metadata: Metadata = { title: "Upload Excel" };

export default function Page() {
  return <Import />;
}
