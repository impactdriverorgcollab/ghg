"use client";

import type { ReactNode } from "react";
import { useMe } from "./MeContext";
import { PageHeading } from "./parts";

/** The framework screens show every project's knowledge, so only the Impact Driver and Uptonville team may open them. */
export function InternalOnly({ children }: { children: ReactNode }) {
  const { me } = useMe();
  if (!me.internal) {
    return (
      <div>
        <PageHeading title="Not available">This screen is for the Impact Driver and Uptonville team.</PageHeading>
      </div>
    );
  }
  return <>{children}</>;
}
