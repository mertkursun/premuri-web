import { Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { PATHS } from "../../routes/paths";
import { ConsoleLink } from "../../routes/Redirect";

export function NewPatientLink() {
  const { t } = useTranslation("console");
  return (
    <ConsoleLink className="pc-btn pc-btn--primary" to={PATHS.patientsNew}>
      <Plus size={16} aria-hidden="true" />
      {t("overview.newPatient")}
    </ConsoleLink>
  );
}
