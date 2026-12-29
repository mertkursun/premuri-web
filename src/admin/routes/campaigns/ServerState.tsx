import { useTranslation } from "react-i18next";
import { Notice } from "../../../console/components/ui/Notice";
import type { CampaignList } from "./model";

/** Says why nothing would go out; silent when the server is set to send. */
export function ServerState({ sending }: { sending: CampaignList["sending"] }) {
  const { t } = useTranslation();
  if (!sending.isEnabled) return <Notice tone="info">{t("campaigns.server.disabled")}</Notice>;
  return sending.mode === "all" ? null : <Notice tone="info">{t("campaigns.server.mode")}</Notice>;
}
