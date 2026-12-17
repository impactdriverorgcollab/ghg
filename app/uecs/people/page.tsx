import type { Metadata } from "next";
import { People } from "@/components/uecs/Organisation";

export const metadata: Metadata = { title: "People and roles" };

// Next.js checks, in development only, that moving between pages is instant. These pages show their content once the signed-in person is known, so the check cannot apply and, when it fails, it stops the dev server.
export const instant = false;

export default function Page() {
  return <People />;
}
