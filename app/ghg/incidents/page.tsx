import type { Metadata } from "next";
import { Incidents } from "@/components/ghg/Incidents";

export const metadata: Metadata = { title: "Incidents and measures" };

// Next.js checks, in development only, that moving between pages is instant. These pages show their content once the signed-in person is known, so the check cannot apply and, when it fails, it stops the dev server.
export const instant = false;

export default function Page() {
  return <Incidents />;
}
