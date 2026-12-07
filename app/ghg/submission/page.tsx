import type { Metadata } from "next";
import { Submission } from "@/components/ghg/Submission";

export const metadata: Metadata = { title: "Filing" };

export default function Page() {
  return <Submission />;
}
