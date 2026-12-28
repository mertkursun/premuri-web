import { FileUp } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useImportState } from "../../hooks/useImportState";
import { useOrgScope } from "../../hooks/useOrgScope";
import { canManageStaff } from "../../lib/staffModel";
import { importHref, type ImportFor } from "../../routes/importPath";
import { ConsoleLink } from "../../routes/Redirect";
import type { ImportKind } from "../../services/importContract";

/** "Import from a list" on the page of that list. Drawn only for owner and manager, and only while the server's switch is on. */
export function ImportEntry({ kind, facility, audience }: { kind: ImportKind; facility?: string; audience?: ImportFor }) {
  const { t } = useTranslation("console");
  const { orgId, role } = useOrgScope();
  const isAllowed = canManageStaff(role);
  const state = useImportState(isAllowed ? orgId : "");
  if (!isAllowed || !state.data?.isOpen || !state.data.kinds.includes(kind)) return null;
  return (
    <ConsoleLink className="pc-btn pc-btn--outline pc-btn--md" to={importHref(kind, { facility, for: audience })}>
      <FileUp size={16} aria-hidden="true" />
      {t("importEntry.open")}
    </ConsoleLink>
  );
}
