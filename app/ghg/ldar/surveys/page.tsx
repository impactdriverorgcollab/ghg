import type { Metadata } from "next";
import { LdarSurveys } from "@/components/ghg/LdarSurveys";

export const metadata: Metadata = { title: "Surveys and leaks" };

export default function Page() {
  return <LdarSurveys />;
}
