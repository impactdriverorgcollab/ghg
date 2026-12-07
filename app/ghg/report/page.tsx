import type { Metadata } from "next";
import { Report } from "@/components/ghg/Report";

export const metadata: Metadata = { title: "Report text" };

export default function Page() {
  return <Report />;
}
