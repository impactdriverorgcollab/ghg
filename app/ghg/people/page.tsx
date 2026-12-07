import type { Metadata } from "next";
import { People } from "@/components/ghg/People";

export const metadata: Metadata = { title: "People and roles" };

export default function Page() {
  return <People />;
}
