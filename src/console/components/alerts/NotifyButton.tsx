import { Bell } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useNotifyPermission } from "../../hooks/useAlertNotifications";
import { Button } from "../ui/Button";

/** The browser's permission prompt opens from this click and from nowhere else. */
export function NotifyButton() {
  const { t } = useTranslation("console");
  const { permission, request } = useNotifyPermission();
  if (permission === "default") {
    return (
      <Button variant="outline" onClick={() => void request()}>
        <Bell size={16} aria-hidden="true" />
        {t("alerts.notifyOn")}
      </Button>
    );
  }
  return <p className="pc-caption" role="status">{t(`alerts.notify.${permission}`)}</p>;
}
