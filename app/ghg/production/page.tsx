import type { Metadata } from "next";
import { Production } from "@/components/ghg/Production";

export const metadata: Metadata = { title: "Production" };

export default function Page() {
  return <Production />;
}
