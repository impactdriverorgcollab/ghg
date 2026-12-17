import type { Metadata } from "next";
import { WithParam } from "@/components/uecs/Param";
import { RegisterByName } from "@/components/uecs/Pages";

export const metadata: Metadata = { title: "Register" };

// Next.js checks, in development only, that moving between pages is instant. These pages show their content once the signed-in person is known, so the check cannot apply and, when it fails, it stops the dev server.
export const instant = false;

export default function Page({ params }: { params: Promise<{ entity: string }> }) {
  return <WithParam params={params} render={({ entity }) => <RegisterByName entity={entity} />} />;
}
