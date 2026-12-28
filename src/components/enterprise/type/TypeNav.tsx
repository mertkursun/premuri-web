import { useTranslation } from "react-i18next";
import { ENTERPRISE_TYPES, typePath, type EnterpriseType } from "../../../config/enterprise";
import { Link } from "../../../router/Link";
import { TYPE_ICONS } from "./typeIcons";

/** The three kinds of organisation, one link each; the page one is on is marked. */
export default function TypeNav({ current }: { current: EnterpriseType }) {
  const { t, i18n } = useTranslation("enterpriseTypes");
  return (
    <nav className="types" aria-label={t("common.types")}>
      {ENTERPRISE_TYPES.map((type) => {
        const Icon = TYPE_ICONS[type];
        return (
          <Link key={type} to={typePath(type, i18n.language)} aria-current={type === current ? "page" : undefined}>
            <Icon size={16} aria-hidden="true" />
            {t(`${type}.name`)}
          </Link>
        );
      })}
    </nav>
  );
}
