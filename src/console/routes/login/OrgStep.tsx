import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "../../auth/authContext";
import { orderOrgs } from "../../auth/loginFlow";
import { useOrg } from "../../auth/orgContext";
import { useLoginSteps } from "../../auth/useLoginSteps";
import { OrgPicker } from "../../components/auth/OrgPicker";
import { StepHeader } from "../../components/auth/StepHeader";
import { Notice } from "../../components/ui/Notice";
import { usePageMeta } from "../../hooks/usePageMeta";
import { fetchOrgRole } from "../../services/orgSession";
import { isConsoleMembership, isConsoleRole } from "../../types/org";
import { PATHS, withQuery } from "../paths";
import { ConsoleLink } from "../Redirect";

/** O1 · organization choice (DESIGN-CONSOLE §8.3). A single organization opens without this screen. */
export function OrgStep() {
  const { t, i18n } = useTranslation("console");
  const { email } = useAuth();
  const org = useOrg();
  const steps = useLoginSteps();
  const headingRef = usePageMeta(t("meta.org"));
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [hasRoleChanged, setHasRoleChanged] = useState(false);
  const usable = orderOrgs(org.memberships.filter(isConsoleMembership), org.lastUsedOrgId, i18n.language);
  const onlyOrg = usable.length === 1 ? usable[0] : null;
  const { openOrg } = steps;

  useEffect(() => {
    if (org.status === "ready" && onlyOrg) openOrg(onlyOrg);
  }, [org.status, onlyOrg, openOrg]);

  const pick = async (orgId: string) => {
    const membership = usable.find((m) => m.orgId === orgId);
    if (!membership) return;
    setOpeningId(orgId);
    setHasRoleChanged(false);
    /* The list may be minutes old: confirm the live role before entering (offboarding takes effect at once, PRD §8.4). */
    const live = await fetchOrgRole(orgId);
    if (live.ok && (live.data === null || !isConsoleRole(live.data))) {
      setOpeningId(null);
      setHasRoleChanged(true);
      await org.reload().catch(() => []);
      return;
    }
    openOrg(membership);
  };

  const back = { to: PATHS.login, label: t("common.otherAccount"), onClick: () => void steps.switchAccount() };
  return (
    <div className="pc-step">
      <StepHeader
        title={t("org.title")}
        lead={usable.length > 1 ? t("org.lead", { count: usable.length }) : undefined}
        eyebrow={email}
        headingRef={headingRef}
      />
      {hasRoleChanged ? <Notice tone="info">{t("org.roleChanged")}</Notice> : null}
      {org.status === "loading" || org.status === "idle" ? (
        <p className="pc-caption" role="status">
          {t("common.loading")}
        </p>
      ) : null}
      {org.status === "error" ? (
        <Notice tone="error" icon="offline" action={<button type="button" className="pc-btn pc-btn--soft pc-btn--sm" onClick={() => void org.reload().catch(() => [])}>{t("common.retry")}</button>}>
          {t("org.failed")}
        </Notice>
      ) : null}
      {org.status === "ready" && usable.length === 0 ? <Notice tone="info">{t("org.empty")}</Notice> : null}
      {usable.length > 1 ? <OrgPicker orgs={usable} lastUsedOrgId={org.lastUsedOrgId} openingOrgId={openingId} onPick={(id) => void pick(id)} /> : null}
      {org.status === "ready" ? (
        <ConsoleLink className={usable.length === 0 ? "pc-btn pc-btn--primary pc-btn--lg pc-btn--block" : "pc-link"} to={withQuery(PATHS.invite, { next: steps.next })}>
          {t(usable.length === 0 ? "joinInvite.open" : "joinInvite.openOther")}
        </ConsoleLink>
      ) : null}
      <a className="pc-link" href={back.to} onClick={(event) => {
        event.preventDefault();
        back.onClick();
      }}>
        {back.label}
      </a>
    </div>
  );
}
