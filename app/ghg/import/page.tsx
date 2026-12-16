import type { Metadata } from "next";
import { Import } from "@/components/ghg/Import";

export const metadata: Metadata = { title: "Upload Excel" };

// Next.js checks, in development only, that moving between pages is instant. These pages show their content once the signed-in person is known, so the check cannot apply and, when it fails, it stops the dev server.
export const instant = false;

export default function Page() {
  return <Import />;
}
