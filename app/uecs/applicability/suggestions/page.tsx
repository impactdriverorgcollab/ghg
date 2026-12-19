import type { Metadata } from "next";
import { Suggestions } from "@/components/uecs/Suggestions";

export const metadata: Metadata = { title: "Suggested decisions" };

// Next.js checks, in development only, that moving between pages is instant. These pages show their content once the signed-in person is known, so the check cannot apply and, when it fails, it stops the dev server.
export const instant = false;

export default function Page() {
  return <Suggestions />;
}
