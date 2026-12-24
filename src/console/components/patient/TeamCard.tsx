import { useTranslation } from "react-i18next";
import { splitTeam } from "../../lib/detailModel";
import type { GroupTeamMember } from "../../types/org";
import { Avatar } from "../ui/Avatar";

/** Staff and family are two lists: staff take seats, family members do not. */
export function TeamCard({ team }: { team: readonly GroupTeamMember[] }) {
  const { t } = useTranslation("console");
  const { staff, family } = splitTeam(team);
  return (
    <section className="pc-card pc-block pc-col-8" aria-labelledby="team-title">
      <h2 className="pc-subtitle" id="team-title">{t("detail.team")}</h2>
      <div className="pc-team">
        <TeamList title={t("detail.staff", { count: staff.length })} members={staff} empty={t("detail.noStaff")} />
        <TeamList title={t("detail.family", { count: family.length })} members={family} empty={t("detail.noFamily")} isFamily />
      </div>
    </section>
  );
}

function TeamList({ title, members, empty, isFamily = false }: { title: string; members: readonly GroupTeamMember[]; empty: string; isFamily?: boolean }) {
  const { t } = useTranslation("console");
  return (
    <div>
      <h3 className="pc-caption">{title}</h3>
      {members.length === 0 ? <p className="pc-caption">{empty}</p> : null}
      <ul className="pc-people">
        {members.map((member) => {
          const name = member.name ?? t("detail.unnamed");
          return (
            <li key={member.userId}>
              <Avatar id={member.userId} name={name} isNeutral={isFamily} />
              <span>
                <strong>{name}</strong>
                <span className="pc-cell-sub">{t(`groupRole.${member.role}`)}</span>
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
