import type { Metadata } from "next";
import { AdminReminders } from "@/components/ghg/AdminReminders";

export const metadata: Metadata = { title: "Deadline reminders" };

export default function Page() {
  return <AdminReminders />;
}
