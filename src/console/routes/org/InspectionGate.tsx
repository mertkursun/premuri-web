import { lazy, Suspense } from "react";
import { LoadError, LoadingState } from "../../components/ui/states";
import { useAiState } from "../../hooks/useConsoleAi";
import { useOrgScope } from "../../hooks/useOrgScope";
import { NotFoundPage } from "./NotFoundPage";

const InspectionPage = lazy(() => import("./InspectionPage").then((module) => ({ default: module.InspectionPage })));

/** The door of `/console/inspection`: switched off, or a server without it, is an address without a page. */
export function InspectionGate() {
  const { orgId } = useOrgScope();
  const state = useAiState();
  if (state.isPending) return <LoadingState />;
  if (state.error && state.data === undefined) return <LoadError error={state.error} onRetry={() => void state.refetch()} />;
  if (!state.data?.features.includes("inspection")) return <NotFoundPage />;
  return (
    <Suspense fallback={<LoadingState />}>
      <InspectionPage key={orgId} />
    </Suspense>
  );
}
