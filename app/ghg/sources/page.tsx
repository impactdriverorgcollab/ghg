import type { Metadata } from "next";
import { Sources } from "@/components/ghg/Sources";

export const metadata: Metadata = { title: "Source inventory" };

export default function Page() {
  return <Sources />;
}
