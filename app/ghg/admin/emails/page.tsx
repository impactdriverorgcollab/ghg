import type { Metadata } from "next";
import { AdminEmails } from "@/components/ghg/Admin";

export const metadata: Metadata = { title: "Email log" };

export default function Page() {
  return <AdminEmails />;
}
