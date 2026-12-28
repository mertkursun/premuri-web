import { lazy, Suspense } from "react";
import { LoadError, LoadingState } from "../../components/ui/states";
import { useImportState } from "../../hooks/useImportState";
import { useOrgScope } from "../../hooks/useOrgScope";
import { NotFoundPage } from "./NotFoundPage";

/* The wizard, its texts and the file reader load only for somebody who opens it. */
const ImportPage = lazy(() => import("./ImportPage").then((module) => ({ default: module.ImportPage })));

/** The door of `/console/import`: switched off, or a server without the functions, is an address without a page. */
export function ImportGate() {
  const { orgId } = useOrgScope();
  const state = useImportState(orgId);
  if (!state.data) return state.error ? <LoadError error={state.error} onRetry={() => void state.refetch()} /> : <LoadingState />;
  if (!state.data.isOpen) return <NotFoundPage />;
  return (
    <Suspense fallback={<LoadingState />}>
      <ImportPage key={orgId} server={state.data} />
    </Suspense>
  );
}
