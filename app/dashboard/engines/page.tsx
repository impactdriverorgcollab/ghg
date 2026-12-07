import type { Metadata } from "next";
import { EnginesList } from "@/components/dashboard/EnginesList";

export const metadata: Metadata = { title: "Platform engines" };

export default function EnginesPage() {
  return <EnginesList />;
}
