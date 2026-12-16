import type { Metadata } from "next";
import { Instruments } from "@/components/ghg/Instruments";

export const metadata: Metadata = { title: "Instrument data" };

// Next.js checks, in development only, that moving between pages is instant. These pages show their content once the signed-in person is known, so the check cannot apply and, when it fails, it stops the dev server.
export const instant = false;

export default function Page() {
  return <Instruments />;
}
