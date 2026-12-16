import type { Metadata } from "next";
import { Gmp } from "@/components/ghg/Gmp";

export const metadata: Metadata = { title: "Emissions management plan" };

// Next.js checks, in development only, that moving between pages is instant. These pages show their content once the signed-in person is known, so the check cannot apply and, when it fails, it stops the dev server.
export const instant = false;

export default function Page() {
  return <Gmp />;
}
