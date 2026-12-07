import type { Metadata } from "next";
import { AdminAccess } from "@/components/ghg/Admin";

export const metadata: Metadata = { title: "Access and invitations" };

export default function Page() {
  return <AdminAccess />;
}
