import type { Metadata } from "next";
import { LdarEquipment } from "@/components/ghg/LdarEquipment";

export const metadata: Metadata = { title: "Equipment data" };

export default function Page() {
  return <LdarEquipment />;
}
