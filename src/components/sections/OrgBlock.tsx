import { ArrowRight, Check } from "lucide-react";
import { useTranslation } from "react-i18next";
import { demoLabel, ENTERPRISE_TYPES, LEAD_HREF, typePath, type EnterpriseType } from "../../config/enterprise";
import type { ShotId } from "../../config/enterpriseShots";
import { DEMO_ENTRY_PATH } from "../../console/routes/paths";
import { Link } from "../../router/Link";
import ShotImage from "../enterprise/ShotImage";
import { TYPE_ICONS } from "../enterprise/type/typeIcons";
import Reveal from "../ui/Reveal";
import SplitText from "../ui/SplitText";
import "./OrgBlock.css";

const CARD_SHOTS: Readonly<Record<EnterpriseType, ShotId>> = { homeCare: "homecareShifts", careHome: "careBoard", nursingHome: "nursingDaily" };

/** For organisations: a band of day inside the page's night. Three kinds, each with a real screen and the way to its page; then the demo and the request. */
export default function OrgBlock() {
  const { t, i18n } = useTranslation("home");
  const label = demoLabel();
  return (
    <section className="org" id="organisations" aria-labelledby="org-title">
      <Reveal className="org__halo" aria-hidden="true" />
      <div className="wrap">
        <Reveal as="p" className="eyebrow org__eyebrow">{t("org.eyebrow")}</Reveal>
        <SplitText id="org-title" className="org__title" text={t("org.title")} />
        <ul className="org__grid">
          {ENTERPRISE_TYPES.map((type, index) => {
            const Icon = TYPE_ICONS[type];
            const items = t(`org.cards.${type}.items`, { returnObjects: true }) as string[];
            return (
              <Reveal as="li" key={type} index={index} className="orgcard">
                <Reveal index={index + 1} className="orgcard__shot"><ShotImage id={CARD_SHOTS[type]} alt={t(`org.cards.${type}.alt`)} /></Reveal>
                <div className="orgcard__body">
                  <div className="orgcard__head">
                    <span className="orgcard__icon"><Icon size={20} aria-hidden="true" /></span>
                    <h3>{t(`org.cards.${type}.title`)}</h3>
                  </div>
                  <ul className="orgcard__ticks">
                    {items.map((item) => <li key={item}><Check size={18} aria-hidden="true" /><span>{item}</span></li>)}
                  </ul>
                  <Link className="orgcard__link" to={typePath(type, i18n.language)}>
                    <span>{t("org.more")}<span className="visually-hidden">{t(`org.cards.${type}.moreFor`)}</span></span>
                    <ArrowRight size={18} aria-hidden="true" />
                  </Link>
                </div>
              </Reveal>
            );
          })}
        </ul>
        <Reveal className="org__actions">
          {label ? <a className="org__btn" href={DEMO_ENTRY_PATH} data-track="enterprise_cta" data-track-cta="demo" data-track-place="home">{t(`org.demo.${label}`)}</a> : null}
          <Link className={label ? "org__btn org__btn--line" : "org__btn"} to={LEAD_HREF} data-track="enterprise_cta" data-track-cta="contact" data-track-place="home">{t("org.request")}</Link>
        </Reveal>
        {label ? <Reveal as="p" index={1} className="org__note">{t("org.demo.note")}</Reveal> : null}
      </div>
    </section>
  );
}
