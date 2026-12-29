import { useTranslation } from "react-i18next";
import { Empty } from "../../components/states";
import { Facts, Section } from "../../components/Facts";
import { Table } from "../../components/Table";
import { dash, dateTime, day } from "../../format";
import type { UserCard } from "./model";

export function AccountSection({ card }: { card: UserCard }) {
  const { t } = useTranslation();
  const yesNo = (value: boolean) => t(value ? "user.yes" : "user.no");
  const providers = card.account?.providers.map((p) => t(`user.provider.${p}`, p)).join(", ");
  const org = card.orgRoles.map((r) => `${t(`user.roles.${r.role}`)} (${t(r.status === "active" ? "user.active" : "user.inactive")})`);
  return (
    <Section title={t("user.account")}>
      <Facts items={[
        [t("user.email"), card.account?.email ?? dash],
        [t("user.phone"), card.phone ?? dash],
        [t("user.language"), card.language ?? dash],
        [t("user.timezone"), card.timezone ?? dash],
        [t("user.createdAt"), day(card.createdAt)],
        [t("user.lastSignIn"), dateTime(card.account?.lastSignInAt)],
        [t("user.providers"), providers || dash],
        [t("user.device"), card.device ? [card.device.name, card.device.platform].filter(Boolean).join(" · ") : dash],
        [t("user.lastSeen"), dateTime(card.device?.lastSeenAt)],
        [t("user.push"), yesNo(card.hasPush)],
        [t("user.marketing"), yesNo(card.marketingConsent)],
        [t("user.org"), org.length > 0 ? org.join(", ") : t("user.no")],
      ]} />
    </Section>
  );
}

export function PlanSection({ card }: { card: UserCard }) {
  const { t } = useTranslation();
  const addons = card.addons.map((a) => `${a.entitlement} (${t(a.isActive ? "user.active" : "user.inactive")})`);
  return (
    <Section title={t("user.plan")}>
      <Facts items={[
        [t("user.tier"), card.plan?.tier ?? "free"],
        [t("user.store"), card.plan ? t(`subs.stores.${card.plan.source}`) : dash],
        [t("user.product"), card.plan?.productId ?? dash],
        [t("user.expires"), day(card.plan?.expiresAt)],
        [t("user.willRenew"), t(card.plan?.willRenew ? "user.yes" : "user.no")],
        [t("user.trial"), day(card.trialEndsAt)],
        [t("user.addons"), addons.join(", ") || dash],
        [t("user.aiCredits"), card.aiCredits],
      ]} />
    </Section>
  );
}

/** Role and plan only: the panel never shows a group's name or kind. */
export function GroupsSection({ card }: { card: UserCard }) {
  const { t } = useTranslation();
  const rows = card.groups.map((group, index) => ({ ...group, no: index + 1 }));
  return (
    <Section title={t("user.groups")}>
      {rows.length === 0 ? <Empty title={t("user.noGroups")} /> : (
        <Table caption={t("user.groups")} rows={rows} rowKey={(row) => String(row.no)} columns={[
          { id: "no", label: t("user.groupNo"), cell: (row) => row.no },
          { id: "role", label: t("user.role"), cell: (row) => t(`user.roles.${row.role}`) },
          { id: "plan", label: t("user.groupPlan"), cell: (row) => row.plan },
        ]} />
      )}
    </Section>
  );
}
