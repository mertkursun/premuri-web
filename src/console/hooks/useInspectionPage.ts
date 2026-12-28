import type { PageAccess } from "../components/shell/menu";
import { INSPECTION_PAGE, INSPECTION_PATH } from "../routes/inspectionPath";
import { useHasFeature } from "./useConsoleAi";

/** The page of this address once the server has said the feature is on; null otherwise. */
export function useInspectionPage(path: string): PageAccess | null {
  const isOn = useHasFeature("inspection");
  return path === INSPECTION_PATH && isOn ? INSPECTION_PAGE : null;
}
