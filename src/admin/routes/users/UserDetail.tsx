import { useTranslation } from "react-i18next";
import { Notice } from "../../../console/components/ui/Notice";
import { QueryBody } from "../../components/QueryBody";
import type { AdminCall } from "../../services/call";
import { useAdminQuery } from "../../services/useAdmin";
import { DangerZone } from "./DangerZone";
import type { UserCard } from "./model";
import { SupportActions } from "./SupportActions";
import { AccountSection, GroupsSection, PlanSection } from "./UserSections";

export function UserDetail({ call, userId }: { call: AdminCall; userId: string }) {
  const query = useAdminQuery<UserCard>(call, "users.card", { userId });
  return <QueryBody query={query}>{(card) => <UserView call={call} card={card} />}</QueryBody>;
}

function UserView({ call, card }: { call: AdminCall; card: UserCard }) {
  const { t } = useTranslation();
  const isDemo = card.isDemo || card.account?.isDemo === true;
  const isProtected = isDemo || card.isAdmin;
  return (
    <div className="pc-stack">
      <h2 className="pc-title">{card.fullName ?? t("user.noName")}</h2>
      {isDemo ? <Notice tone="info">{t("user.isDemo")}</Notice> : null}
      {card.isAdmin ? <Notice tone="info">{t("user.isAdmin")}</Notice> : null}
      <AccountSection card={card} />
      <PlanSection card={card} />
      <GroupsSection card={card} />
      {isProtected ? null : (
        <>
          <SupportActions call={call} card={card} />
          <DangerZone call={call} card={card} />
        </>
      )}
    </div>
  );
}
