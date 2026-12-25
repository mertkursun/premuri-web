import { Bell, BellOff } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useMyDeliveries } from "../../hooks/orgQueries";
import { keys } from "../../hooks/queryKeys";
import { useOrgAction } from "../../hooks/useOrgAction";
import { useOrgScope } from "../../hooks/useOrgScope";
import { BADGE_MAX, isNewDelivery } from "../../lib/notifyModel";
import { canManageStaff } from "../../lib/staffModel";
import { PATHS, withQuery } from "../../routes/paths";
import { ConsoleLink } from "../../routes/Redirect";
import { markDeliveriesSeen } from "../../services/notifications";
import { Button } from "../ui/Button";
import { EmptyState, LoadError, LoadingState, OrgErrorNotice } from "../ui/states";
import { DeliveryRow } from "./DeliveryRow";

const PANEL_ID = "pc-notify-center";

/**
 * The bell of the top bar (gap plan G23): what was sent to the signed-in person in the last 7 days. Not modal: Escape
 * and a press outside close it and the focus goes back to the bell. It never opens by itself and plays no sound.
 */
export function NotifyCenter() {
  const { t } = useTranslation("console");
  const { orgId, userId, format, role } = useOrgScope();
  const deliveries = useMyDeliveries(orgId, userId);
  const marking = useOrgAction();
  const [isOpen, setIsOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const bell = useRef<HTMLButtonElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  /* A failed read keeps the last known answer; without one no counter is drawn, so no wrong "0" is shown. */
  const unread = deliveries.data?.unread ?? null;

  useEffect(() => {
    if (!isOpen) return;
    heading.current?.focus();
    const onPointer = (event: PointerEvent) => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setIsOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    return () => document.removeEventListener("pointerdown", onPointer);
  }, [isOpen]);
  const close = () => {
    setIsOpen(false);
    bell.current?.focus();
  };

  return (
    <div
      className="pc-notify"
      ref={root}
      onKeyDown={(event) => {
        if (event.key === "Escape" && isOpen) close();
      }}
      onBlur={(event) => {
        /* Not a modal: once the keyboard leaves the bell and its panel, the panel does not stay open over the page. */
        if (isOpen && event.relatedTarget instanceof Node && !event.currentTarget.contains(event.relatedTarget)) setIsOpen(false);
      }}
    >
      <button
        type="button"
        ref={bell}
        className="pc-icon-btn pc-notify__bell"
        aria-label={unread ? t("notify.center.bellNew", { count: unread }) : t("notify.center.bell")}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-controls={isOpen ? PANEL_ID : undefined}
        onClick={() => setIsOpen(!isOpen)}
      >
        <Bell size={20} aria-hidden="true" />
        {unread ? <span className="pc-notify__badge pc-num" aria-hidden="true">{unread > BADGE_MAX ? `${BADGE_MAX}+` : format.number(unread)}</span> : null}
      </button>
      <p className="pc-sr" role="status">{unread ? t("notify.center.newCount", { count: unread }) : null}</p>
      {isOpen ? (
        <section className="pc-notify__panel" id={PANEL_ID} role="dialog" aria-labelledby={`${PANEL_ID}-title`}>
          <div className="pc-block__head">
            <h2 className="pc-subtitle" id={`${PANEL_ID}-title`} tabIndex={-1} ref={heading}>{t("notify.center.title")}</h2>
            {unread ? (
              <Button variant="outline" size="sm" isLoading={marking.isPending} onClick={() => void marking.run(() => markDeliveriesSeen(orgId), [keys.deliveries(orgId, userId)])}>
                {t("notify.center.markSeen")}
              </Button>
            ) : null}
          </div>
          {marking.error ? <OrgErrorNotice error={marking.error} /> : null}
          {!deliveries.data ? (
            deliveries.error ? <LoadError error={deliveries.error} onRetry={() => void deliveries.refetch()} /> : <LoadingState />
          ) : deliveries.data.rows.length === 0 ? (
            <EmptyState icon={BellOff} title={t("notify.center.emptyTitle")} body={t("notify.center.emptyBody")} />
          ) : (
            <ul className="pc-notify__list">
              {deliveries.data.rows.map((delivery, index) => (
                <DeliveryRow key={delivery.id} delivery={delivery} isNew={isNewDelivery(index, deliveries.data.unread)} onNavigate={() => setIsOpen(false)} />
              ))}
            </ul>
          )}
          <div className="pc-notify__foot">
            <p className="pc-caption">{t("notify.center.foot")}</p>
            {canManageStaff(role) ? <ConsoleLink className="pc-delivery__link" to={withQuery(PATHS.audit, { view: "deliveries" })} onClick={() => setIsOpen(false)}>{t("notify.all.title")}</ConsoleLink> : null}
            <ConsoleLink className="pc-delivery__link" to={PATHS.settings} onClick={() => setIsOpen(false)}>{t("settings.myNotify.title")}</ConsoleLink>
          </div>
        </section>
      ) : null}
    </div>
  );
}
