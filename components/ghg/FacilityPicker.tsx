"use client";

import Link from "next/link";
import { useCallback, useState, type ReactNode } from "react";
import { SelectField } from "@/components/ui/form";
import { ghg, type Facility } from "@/lib/ghg";
import { Loaded, useResource } from "@/components/dashboard/resource";
import { Empty } from "./ui";

/** Loads the company's facilities, lets the person pick one, and hands it to the screen. Says what to do if there are none. */
export function FacilityPicker({ companyId, children }: { companyId: string; children: (facility: Facility, picker: ReactNode, all: Facility[]) => ReactNode }) {
  const load = useCallback((t: string) => ghg.facilities(t, companyId), [companyId]);
  const [res, reload] = useResource(load);
  const [chosen, setChosen] = useState("");

  return (
    <Loaded
      resource={res}
      reload={reload}
      empty={(d) =>
        d.length === 0 ? (
          <Empty>
            This company has no facilities yet. <Link href="/ghg/facilities" className="font-semibold underline underline-offset-2">Add a facility first</Link>.
          </Empty>
        ) : null
      }
    >
      {(all) => {
        const facility = all.find((f) => f.id === chosen) ?? all[0];
        const picker = (
          <SelectField label="Facility" name="facility" value={facility.id} onChange={(e) => setChosen(e.target.value)}>
            {all.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name} ({f.facility_type})
              </option>
            ))}
          </SelectField>
        );
        return <>{children(facility, picker, all)}</>;
      }}
    </Loaded>
  );
}
