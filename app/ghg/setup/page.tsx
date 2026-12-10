import type { Metadata } from "next";
import { Setup } from "@/components/ghg/Setup";

export const metadata: Metadata = { title: "Company setup" };

export default function Page() {
  return <Setup />;
}
