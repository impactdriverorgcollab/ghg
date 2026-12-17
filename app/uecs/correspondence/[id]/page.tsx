import type { Metadata } from "next";
import { WithParam } from "@/components/uecs/Param";
import { GenericDetail } from "@/components/uecs/Workflows";

export const metadata: Metadata = { title: "Correspondence" };

// Next.js checks, in development only, that moving between pages is instant. These pages show their content once the signed-in person is known, so the check cannot apply and, when it fails, it stops the dev server.
export const instant = false;

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return <WithParam params={params} render={({ id }) => <GenericDetail entity="correspondence" id={id} back="/uecs/correspondence" backLabel="All correspondence" evidenceType="correspondence" category="regulator_correspondence" />} />;
}
