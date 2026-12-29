import { useTranslation } from "react-i18next";
import { Section } from "../../components/Facts";
import type { AdminCall } from "../../services/call";
import { PendingList } from "./PendingList";

export function PendingPage({ call }: { call: AdminCall }) {
  const { t } = useTranslation();
  return (
    <Section title={t("pending.title")}>
      <p>{t("pending.lead")}</p>
      <PendingList call={call} />
    </Section>
  );
}
