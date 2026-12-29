import { Inbox, Loader } from "lucide-react";
import { useTranslation } from "react-i18next";

export function Loading() {
  const { t } = useTranslation();
  return (
    <div className="pc-loading" aria-busy="true">
      <p className="pc-sr" role="status">{t("common.loading")}</p>
      <Loader className="pc-spin pc-loading__icon" size={24} aria-hidden="true" />
    </div>
  );
}

export function Empty({ title }: { title: string }) {
  return (
    <div className="pc-empty pc-empty--plain">
      <span className="pc-empty__icon" aria-hidden="true"><Inbox size={24} /></span>
      <h3 className="pc-empty__title">{title}</h3>
    </div>
  );
}
