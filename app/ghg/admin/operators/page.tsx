import type { Metadata } from "next";
import { AdminOperators } from "@/components/ghg/Admin";

export const metadata: Metadata = { title: "Operators" };

export default function Page() {
  return <AdminOperators />;
}
