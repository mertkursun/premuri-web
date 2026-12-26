import { lazy, Suspense, type ReactNode } from "react";
import { LoadingState } from "../../../components/ui/states";
import { useFacilityMode } from "../../../hooks/facility/useFacilityMode";

/* One chunk for all facility pages; an organisation that is not in facility mode never loads it. */
const FacilityPages = lazy(() => import("./FacilityPages").then((module) => ({ default: module.FacilityPages })));

/**
 * The door of every facility address. Mode on: the facility page. Mode off (home care, demo, a server without the
 * migrations, a failed read): `otherwise`, which is what the console showed at this address before facility mode existed.
 */
export function FacilityGate({ path, otherwise }: { path: string; otherwise: ReactNode }) {
  const { isOn, isPending } = useFacilityMode();
  if (isPending) return <LoadingState />;
  if (!isOn) return otherwise;
  return (
    <Suspense fallback={<LoadingState />}>
      <FacilityPages path={path} />
    </Suspense>
  );
}
