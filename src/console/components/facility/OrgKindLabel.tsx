import { useTranslation } from "react-i18next";
import { useOrgFacilityKind } from "../../hooks/facility/useFacilityKind";
import { Tag } from "../ui/Tag";

/**
 * The organisation's type under its name in the rail: "Bakım merkezi", "Huzurevi" or "Karma tesis". Renders nothing
 * for a home-care organisation, while the kind is being read and when it cannot be read.
 */
export function OrgKindLabel() {
  const { t } = useTranslation("console");
  const kind = useOrgFacilityKind();
  if (!kind) return null;
  return (
    <p className="pc-rail__kind">
      <span className="pc-sr">{t("facility.orgKind.label")}: </span>
      <Tag>{t(`facility.orgKind.${kind}`)}</Tag>
    </p>
  );
}
