import { useOrg } from "../auth/orgContext";
import type { PageAccess } from "../components/shell/menu";
import { IMPORT_PAGE, IMPORT_PATH } from "../routes/importPath";
import { useImportState } from "./useImportState";

/** The import page of this address, once the server has said that it is switched on; null otherwise (the address is not a page). */
export function useImportPage(path: string): PageAccess | null {
  const { selectedOrgId } = useOrg();
  const state = useImportState(path === IMPORT_PATH ? (selectedOrgId ?? "") : "");
  return path === IMPORT_PATH && state.data?.isOpen === true ? IMPORT_PAGE : null;
}
