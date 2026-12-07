import type { Metadata } from "next";
import { AccessAdmin } from "@/components/admin/AccessAdmin";

export const metadata: Metadata = { title: "Manage access" };

export default function AccessPage() {
  return <AccessAdmin />;
}
