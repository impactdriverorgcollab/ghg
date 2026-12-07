import type { Metadata } from "next";
import { Facilities } from "@/components/ghg/Facilities";

export const metadata: Metadata = { title: "Facilities" };

export default function Page() {
  return <Facilities />;
}
